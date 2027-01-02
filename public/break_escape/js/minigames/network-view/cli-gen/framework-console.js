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
    findFinding, findingSummary, rowServices, severityWord, falseReason, findingNeeds, needLine,
    isFixed, FIXED_TEXT, statusWord, sessionWho, useResultText, refusalLine, refusalText,
    rowFindings, findingClassWord, isHostRow, techniqueList, workedOn, WORKED_HERE_TEXT
} from '../ops-model.js';
import { REQUEST_FAILED_TEXT, HOST_LOCKED_LABEL, POWERED_DOWN_TAG, REMOTE_OFF_TEXT, DOWN_TAG, NO_ROUTE_TEXT, sessionKeptText, linkOffText } from '../view-texts.js';
import { modulesOf, allModules, modulesCut, moduleOf, moduleOptions, moduleValues, numberedSessions, sessionNumberOf, hostAddress, hostDnsName, advisoryOf, playerWord, GLOBAL_OPTIONS, SELECT_NOTE_TEXT, HOSTS_COLUMNS, heldModuleTypes, tagBeside, accessWords, sessionForNeed, isStepUp } from '../terminal-grammar.js';
import { LOCAL_WHERE, sessionShown, findingCli, findingText, serviceCli, wordsBeside } from './defaults.js';
import { serviceKind } from '../attack-fit.js';
import { DEFENCE_LABEL, SUCCESS_NEXT, tryNextText, NONE_FIT_TEXT } from '../attack-words.js';
import { realismFor, fill as fillRealism } from '../realism/index.js';
import FAILURES, { RUN_FAILURES, UNKNOWN_RUN_FAILURE } from '../realism/failures.js';
import { table as msfTable } from './msf-table.js';
import { entersByItself } from './run-lands.js';
import { banner as msfBanner, TEMPLATES as BANNER_TEMPLATES } from './msf-banner.js';
import { systemFor } from './session-fs.js';

// A scenario's product, label or version in a listing: at most 60 characters (clean-text.js clipField, kept local for the import list)
const clipField = (v) => (v === null || v === undefined ? v : String(v).length > 60 ? `${String(v).slice(0, 57)}...` : String(v));


export const id = 'framework-console';

const SELECT_FIRST_TEXT = 'Select a module first: use <module>';
const NO_MODULES_TEXT = '[-] No results from search';
const SEARCH_ALL_NOTE = 'Type search on its own to list them all.';
// Our own note under a search when the player holds no attack at all
const NO_MATCH_YET_TEXT = 'Your attacks are listed here once a check finds a vulnerability they match: db_nmap -sV --script vuln -p <port> <host>';
const NOTHING_HELD_TEXT = 'You have no attacks yet. Techniques you learn in the mission are listed here.';
const GLOBAL_TITLE = 'Global Options:';
const GLOBAL_HEAD = Object.freeze(['Option', 'Current Setting', 'Description']);
const JOBS_TITLE = 'Jobs';
const NO_JOBS_TEXT = 'No active jobs.';
const VERSION_LINES = Object.freeze(['Framework: 6.4.0-dev', 'Console  : 6.4.0-dev']);
// Our own note under a search with no word, where the list leaves matching modules out
const MORE_ONE_TEXT = '1 more module matches. Type search <word> or search all to list it.';
const MORE_MANY_TEXT = '<n> more modules match. Type search <word> or search all to list them.';
const NO_SESSIONS_TEXT = 'No active sessions.';
const SESSIONS_TITLE = 'Active sessions';
const SESSION_TYPES = Object.freeze({ linux: 'shell linux', windows: 'shell windows' });
const SESSION_INFO_TEXT = '<who> @ <host>';
// Our own note under `sessions` for a session kept through an outage: not lost, and the same number when it answers
const SESSION_KEPT_NOTE = 'Session <n> on <host> is not responding. It is kept, and answers again under the same number once <host> is back.';
const SEARCH_TITLE = 'Matching Modules';
const SEARCH_HINT_TEXT = 'Interact with a module by name or index. For example info <n>, use <n> or use <path>';
const OPTIONS_TITLE_TEXT = 'Module options (<module>):';
const OPTIONS_HINT_TEXT = 'View the full module info with the info, or info -d command.';
const INFO_HINT_TEXT = 'View the full module info with the info -d command.';
// Our block's target line for a module loaded with RHOSTS unset (a path several targets share)
const TARGET_UNSET_TEXT = 'none set: set RHOSTS <address>';
// The same for a module that runs inside a session: the session picks the machine
const TARGET_SESSION_UNSET_TEXT = 'none set: set SESSION <number>';
const LICENSE_TEXT = 'Metasploit Framework License (BSD)';
const INFO_HEADS = Object.freeze({
    name: 'Name:', module: 'Module:', license: 'License:', rank: 'Rank:', disclosed: 'Disclosed:',
    check: 'Check supported:', options: 'Basic options:', description: 'Description:', finding: 'Finding (this console only):'
});
/** `info` writes the rank capitalised, as the real tool does; `search` keeps it lower case. */
const RANK_WORDS = Object.freeze({ excellent: 'Excellent', great: 'Great', good: 'Good', normal: 'Normal', average: 'Average', low: 'Low', manual: 'Manual' });
// The real tool right-aligns the first block's labels on the colon
const INFO_LABEL_W = 12;
const REFERENCES_TEXT = 'References:';
const CHECK_YES_TEXT = 'Yes';
// A framework run (a module with console text) reads like the real tool. The handler line keeps its trailing space.
const HANDLER_TEXT = '[*] Started reverse TCP handler on <lhost>:4444 ';
const SESSION_TEXT = '[*] Command shell session <n> opened';
// A step-up from a session held on the target: the game keeps one session per machine, so the number stays
const STEP_RUN_TEXT = '[*] Running against session <n> (<who> @ <host>)';
const STEP_ADMIN_TEXT = '[+] Session <n> is now an admin session (<who> @ <host>)';
const STEP_ALREADY_TEXT = '[*] Session <n> is already an admin session (<who> @ <host>)';
const SESSION_LINK_TEXT = ' (<lhost>:4444 -> <target>)';
const SESSION_AT_TEXT = ' at <time> +0000';
const AUX_END = Object.freeze(['[*] Scanned 1 of 1 hosts (100% complete)', '[*] Auxiliary module execution completed']);
const EXPLOIT_FAIL_TEXT = '[-] Exploit aborted due to failure: <code>: <target> - <message>';
const EXPLOIT_END_TEXT = '[*] Exploit completed, but no session was created.';
const AUX_FAIL_TEXT = '[-] <target> - <message>';
const CHECK_VULNERABLE_TEXT = '[+] <target> - The target is vulnerable.';
const CHECK_SAFE_TEXT = '[-] <target> - The target is not exploitable. <reason>';
const REAL_TEXT = '<f> is real.';
const NOT_REAL_TEXT = '<f> is not real.';
const CHECK_NOTE_TEXT = "In this console, check tests the finding itself. It doesn't tell you whether this attack fits it.";

const SEARCH_HEAD = ['#', 'Name', 'Disclosure Date', 'Rank', 'Check', 'Description'];
const OPTIONS_HEAD = ['Name', 'Current Setting', 'Required', 'Description'];
const SESSIONS_HEAD = ['Id', 'Name', 'Type', 'Information', 'Connection'];
const HOSTS_HEAD = HOSTS_COLUMNS;
const SERVICES_HEAD = ['host', 'port', 'proto', 'name', 'info'];
const VULNS_HEAD = ['host', 'name', 'status'];
const CREDS_HEAD = ['user', 'private', 'origin', 'where'];
const LIST_TITLES = Object.freeze({ hosts: 'Hosts', services: 'Services', vulns: 'Vulnerabilities', creds: 'Credentials' });
const HOST_ACCOUNT_TEXT = 'account: <who>';
// A machine the server marks headless (no screen or keyboard: sign in through a foothold only)
const NO_SCREEN_TEXT = 'no screen';
const HOSTS_EMPTY_TEXT = 'No hosts found yet. Sweep the network first: db_nmap -sn <range>';
// Our own note when nothing is listed and a network has no route: its hosts cannot be swept until the link answers
const HOSTS_LINK_DOWN_TEXT = 'No hosts found yet. A network link is not responding, so the hosts behind it cannot be listed.';
const SERVICES_EMPTY_TEXT = 'No services found yet. Scan a host first: db_nmap -sV <host>';
// Our note under a listing that holds rows kept from an earlier view (listedMemory): the only mark they get
const EARLIER_SCAN_TEXT = 'Rows for machines that cannot be reached now are from an earlier scan.';
const VULNS_EMPTY_TEXT = 'No vulnerabilities found yet. Check a service first: db_nmap -sV --script vuln -p <port> <host>';
const CREDS_EMPTY_TEXT = 'No passwords held yet. Capture or find one, then type creds again.';
const CREDS_FAILED_TEXT = 'Could not load your passwords. Type creds to try again.';
const CREDS_LOADING_TEXT = '[*] Reading the credentials store...';
// Our own note under creds: captured hashes are held as hashes, not passwords, until cracked (a count only, never a hash)
const HASHES_ONE_TEXT = 'You hold 1 captured password hash that is not cracked yet. Your capture log opens the cracker.';
const HASHES_MANY_TEXT = 'You hold <n> captured password hashes that are not cracked yet. Your capture log opens the cracker.';
const HASHES_WAY_TEXT = 'Crack a captured hash at the $ prompt: ls ~/loot, then john.';
// Our own notes under `hosts -R` / `services -R` when RHOSTS is left as it was
const RHOSTS_NONE_TEXT = 'Nothing matched, so RHOSTS is unchanged.';
const RHOSTS_MANY_TEXT = 'A module here takes one target, so RHOSTS is unchanged. Matched: <list>';
const RHOSTS_DOWN_TEXT = 'The link to <host> is not responding, so RHOSTS is unchanged.';
// Our own notes where `-R` matched rows kept from an earlier scan, which are never set
const RHOSTS_LEFT_TEXT = 'Left out, not reachable right now: <list>';
const RHOSTS_KEPT_ONLY_TEXT = 'RHOSTS is unchanged.';
const WEAKNESS_TEXT = 'Possible vulnerability';
/** A held password is never printed: every one shows as the same mask, whatever its length. */
export const MASKED_SECRET = '********';
const PURPOSES = Object.freeze({ pc: 'client', device: 'device' });
const ORIGINS = Object.freeze({ captured: 'captured', cracked: 'cracked', reset: 'reset', wifi: 'wifi', found: 'found' });
const WHERE_MAX = 24;
const INFO_LABELS = Object.freeze({
    module: 'Module: ', name: 'Name: ', rank: 'Rank: ', disclosed: 'Disclosed: ', check: 'Check: ',
    description: 'Description: ', target: 'Target: ', port: 'Port: ', finding: 'Finding: ', status: 'Status: ',
    risk: 'Risk: ', because: 'Because: '
});

/** Every fixed string this generator can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    `${WORKED_HERE_TEXT}.`, SELECT_FIRST_TEXT, TARGET_UNSET_TEXT, TARGET_SESSION_UNSET_TEXT, NO_MODULES_TEXT, SEARCH_ALL_NOTE, NO_MATCH_YET_TEXT, NOTHING_HELD_TEXT, GLOBAL_TITLE, ...GLOBAL_HEAD, ...GLOBAL_OPTIONS.flat(), SELECT_NOTE_TEXT,
    SEARCH_TITLE, SEARCH_HINT_TEXT, ...Object.values(RANK_WORDS), OPTIONS_TITLE_TEXT, OPTIONS_HINT_TEXT, INFO_HINT_TEXT, LICENSE_TEXT, ...Object.values(INFO_HEADS),
    JOBS_TITLE, NO_JOBS_TEXT, ...VERSION_LINES, MORE_ONE_TEXT, MORE_MANY_TEXT, NO_SESSIONS_TEXT, SESSIONS_TITLE, ...Object.values(SESSION_TYPES), SESSION_INFO_TEXT, SESSION_KEPT_NOTE, REFERENCES_TEXT, CHECK_YES_TEXT,
    CHECK_NOTE_TEXT, ...HOSTS_HEAD, ...SERVICES_HEAD, ...VULNS_HEAD, ...CREDS_HEAD, ...Object.values(LIST_TITLES),
    HOSTS_EMPTY_TEXT, HOSTS_LINK_DOWN_TEXT, HOST_ACCOUNT_TEXT, NO_SCREEN_TEXT, 'This link is not responding: <host> is off.', RHOSTS_NONE_TEXT, RHOSTS_MANY_TEXT, RHOSTS_DOWN_TEXT, RHOSTS_LEFT_TEXT, RHOSTS_KEPT_ONLY_TEXT, SERVICES_EMPTY_TEXT, EARLIER_SCAN_TEXT, VULNS_EMPTY_TEXT, CREDS_EMPTY_TEXT, CREDS_FAILED_TEXT, CREDS_LOADING_TEXT, HASHES_ONE_TEXT, HASHES_MANY_TEXT, HASHES_WAY_TEXT,
    WEAKNESS_TEXT, MASKED_SECRET, '<class> on <service>', '<host>:<port>', '<host>:<port> (<name>)', DEFENCE_LABEL, ...SEARCH_HEAD, ...OPTIONS_HEAD, ...SESSIONS_HEAD, ...Object.values(INFO_LABELS),
    '<description> (<alias>)', '<host id> (<address>)',
    '[*] <host>:<port> - Checking whether <alias> is real',
    '[+] <host>:<port> - <alias> is real.', '[-] <host>:<port> - <alias> is not real. <reason>',
    'Type open <host> to use it.', 'Type sessions -i <n> to use it.',
    '[*] <host>:<port> - Running <module>', 'the attack',
    HANDLER_TEXT, STEP_RUN_TEXT, STEP_ADMIN_TEXT, STEP_ALREADY_TEXT, SESSION_TEXT, SESSION_LINK_TEXT, SESSION_AT_TEXT, ...AUX_END, EXPLOIT_FAIL_TEXT, EXPLOIT_END_TEXT, AUX_FAIL_TEXT,
    CHECK_VULNERABLE_TEXT, CHECK_SAFE_TEXT, REAL_TEXT, NOT_REAL_TEXT,
    // A message that is only a slot is no fixed string; the unknown code's words are the shared ones (ops-model.js)
    ...Object.values(RUN_FAILURES).flatMap(f => [f.code, f.message]).filter(t => !/^<\w+>$/.test(t)), UNKNOWN_RUN_FAILURE.code,
    'msf >', 'msf <type>(<module>) >', '$', ...BANNER_TEMPLATES,
    // The shared refusal lines (realism/failures.js), placeholders written as the rest are
    ...Object.values(FAILURES).map(t => String(t).replace(/\{(\w+)\}/g, '<$1>'))
]);

const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });
const lineOf = (...spans) => spans.filter(s => s !== null);
const note = (text) => [span(text, 'note')];
const str = (v) => String(v ?? '');
const labelled = (key, value) => lineOf(span(INFO_LABELS[key], 'head'), span(str(value)));

/** A machine's one name in every console line: `prn-01.office.lan (10.20.0.12)`, or whichever of the two there is. Never its row id. */
export function hostName(row, view) {
    const address = hostAddress(view, row);
    const name = hostDnsName(view, row);
    return name && address && name !== address ? `${name} (${address})` : (address || name);
}

/** The table a listing prints, in the one order and numbering `use <number>` also reads (terminal-grammar.js `modulesOf`), with `host` (address) and `port`. */
export function moduleList(view, listing = '') {
    return modulesOf(view, listing).map(m => ({ ...m, port: m.service?.port ?? null }));
}

/** The module for a finding (id or alias) and an attack id, or the finding's first module with no attack id; else null. */
export function moduleFor(view, findingId, attackId = null) {
    const hit = findFinding(view, findingId);
    if (!hit) return null;
    return allModules(view).map(m => ({ ...m, port: m.service?.port ?? null }))
        .find(m => m.findingId === hit.finding.id && (attackId === null || m.attackId === attackId)) || null;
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
        : { host: hostAddress(view, hit.row), port: service.port, product: service.product, version: service.version, kind: serviceKind(service, hit.row), user };
    return { m, row: hit.row, view, finding: hit.finding, service, entry: attackId ? realismFor(attackId) : null, values };
}

/** `address:port`, as the real tool prefixes run lines and `vulns` writes a service. */
const addressed = (view, row, port) => {
    const address = hostAddress(view, row);
    return port !== '' && port !== undefined && port !== null ? `${address}:${port}` : address;
};
const target = (aim) => addressed(aim.view, aim.row, aim.values.port ?? '');
/** A realism line filled for this aim. */
const realismLine = (line, aim, values) => fillRealism(line, { ...values, host: hostAddress(aim.view, aim.row) });

/** A table as lines: a head line and one line per row, a span per cell, one span per cell with its width `w`. */
function table(head, rows) {
    const widths = head.map((h, i) => Math.max(h.length, ...rows.map(r => str(r[i]).length)));
    const cells = (r, cls) => r.map((c, i) => (i === r.length - 1
        ? span(str(c), cls) : { ...span(`${str(c)} `, cls), w: Math.min(80, widths[i] + 2) }));
    return [cells(head, 'head'), ...rows.map(r => cells(r))];
}

/** The banner's lines as the log shows them with runs of spaces closed up (Terminal-only text; network-skin-text reads it). */
export const BANNER_SHOWN = Object.freeze([
    ...BANNER_TEMPLATES.map(t => t.replace(/\s+/g, ' ').trim()).filter(t => t.length > 2),
    '=[ metasploit v6.4.0-dev ]', '+ -- --=[ <counts> ]'
]);

/** The module types the banner counts, by the first part of a module path. */
const BANNER_TYPES = Object.freeze({ exploit: 'exploits', auxiliary: 'auxiliary', post: 'post' });

/**
 * The start-up banner (msf-banner.js), the drawing and tip picked by the player's network. The module counts are
 * the modules `search all` lists, by type (heldModuleTypes: none is marked as a fit); one payload, the
 * one `use` names, and no encoders, nops or evasion modules.
 */
export function banner(view = null) {
    const counts = { exploits: 0, auxiliary: 0, payloads: 1, post: 0, encoders: 0, nops: 0, evasion: 0 };
    let types = [];
    try { types = heldModuleTypes(view); } catch (e) { types = []; }
    for (const type of types) counts[BANNER_TYPES[type] || 'exploits'] += 1;
    return msfBanner(str(view?.network?.id), counts);
}

/**
 * `search [word]`: `# Name Disclosure Date Rank Check Description`. No word: the attacks that match each finding's scan,
 * the first few each, and our note on how many more `search all` lists. `search all`: every module a word could list. A word: every held attack
 * whose path, title, alias, host, product or advisory id holds it, matching ones first (a typed id matches on its number).
 */
export function search(view, word = '') {
    const w = str(word).trim().toLowerCase();
    const hits = moduleList(view, w);
    if (!hits.length) {
        // Held attacks become modules only against a finding, so say what brings them up (the banner already counts them)
        const any = moduleList(view, '').length;
        const why = !techniqueList(view).length ? [note(NOTHING_HELD_TEXT)]
            : any ? (w ? [note(SEARCH_ALL_NOTE)] : []) : [note(NO_MATCH_YET_TEXT)];
        return [[span(NO_MODULES_TEXT, 'bad')], ...why];
    }
    const lines = msfTable(SEARCH_TITLE, SEARCH_HEAD, hits.map(m => [m.number, m.module, m.disclosure, m.rank, CHECK_YES_TEXT, m.shared ? m.title : `${m.title} (${m.alias})`]));
    // The real tool's closing line names the last row, then a blank line
    const last = hits[hits.length - 1];
    lines.push([span('')], [span(slots(SEARCH_HINT_TEXT, { n: last.number, path: last.module }))], [span('')]);
    const cut = w ? 0 : modulesCut(view);
    if (cut) lines.push(note(cut === 1 ? MORE_ONE_TEXT : MORE_MANY_TEXT.replace('<n>', String(cut))));
    return lines;
}

/** The selected module of a mode (finding id and attack id), with `host` and `port`. */
function selected(view, mode) {
    const m = moduleOf(view, mode);
    return m ? { ...m, port: m.service?.port ?? null } : null;
}

/** A first-block label, right-aligned on its colon as the real tool prints it. */
const infoLabel = (key, value) => lineOf(span(`${INFO_HEADS[key].padStart(INFO_LABEL_W)} `, 'head'), span(str(value)));
/** A heading on its own line, then its text indented two spaces. */
const infoBlock = (key, text) => [[span(INFO_HEADS[key], 'head')], [span(`  ${str(text)}`)], [span('')]];
/** A line of our own block, two spaces in. */
const findingLine = (key, value) => lineOf(span(`  ${INFO_LABELS[key]}`, 'head'), span(str(value)));
const capital = (w) => RANK_WORDS[w] || w;

/**
 * `info`: the real tool's field order (Name, Module, License, Rank, Disclosed; Check supported; Basic options;
 * Description; References), then our own fields in a block titled as this simulation's, then the closing line.
 */
export function info(view, mode) {
    const m = selected(view, mode);
    if (!m) return [note(SELECT_FIRST_TEXT)];
    const f = m.finding;
    const lines = [
        [span('')],
        infoLabel('name', m.title),
        infoLabel('module', m.module),
        infoLabel('license', LICENSE_TEXT),
        infoLabel('rank', capital(str(m.rank).toLowerCase())),
        ...(m.disclosure ? [infoLabel('disclosed', m.disclosure)] : []),
        [span('')],
        ...infoBlock('check', CHECK_YES_TEXT),
        [span(INFO_HEADS.options, 'head')],
        ...msfTable('', OPTIONS_HEAD, optionRows(view, m, mode), { indent: 2 })
    ];
    if (m.attack?.summary) lines.push(...infoBlock('description', wordsBeside(f, m.attack.summary, advisoryOf(view)?.day)));
    if (m.advisory) lines.push([span(REFERENCES_TEXT, 'head')], [span(`  ${m.advisory}`)], [span('')]);
    lines.push([span(INFO_HEADS.finding, 'head')]);
    if (m.attack?.defence) lines.push(lineOf(span(`  ${DEFENCE_LABEL} `, 'head'), span(m.attack.defence)));
    // RHOSTS unset: no target, so nothing about any one finding. A module that runs inside a session keeps no RHOSTS
    // row, and its SESSION picks the machine
    const inSession = isStepUp(f, m.entry);
    if (inSession ? mode?.opts?.RHOSTS === '' : moduleOptions(m, mode).some(o => o.name === 'RHOSTS' && o.value === '')) {
        lines.push(findingLine('target', inSession ? TARGET_SESSION_UNSET_TEXT : TARGET_UNSET_TEXT), [span('')], [span('')], [span(INFO_HINT_TEXT)], [span('')]);
        return lines;
    }
    lines.push(
        findingLine('target', hostName(m.row, view)),
        findingLine('port', m.port ?? ''),
        findingLine('finding', f.alias),
        findingLine('status', statusWord(f.status)),
        ...(f.severity ? [findingLine('risk', severityWord(f.severity))] : [])
    );
    const why = findingText(f, falseReason(f), advisoryOf(view));
    if (why) lines.push(findingLine('because', why));
    lines.push([span('')], [span('')], [span(INFO_HINT_TEXT)], [span('')]);
    return lines;
}

/** The number of the session held on `row`, '' with none. */
const heldNumber = (view, row) => (row?.session ? String(sessionNumber(view, row)) : '');

/** The options of a module as rows: LHOST is the player's own address, and SESSION the session its need rests on (left blank for a module that runs inside a session), unless they set one. */
function optionRows(view, m, mode) {
    const value = (o) => {
        if (o.value !== '') return o.value;
        if (o.name === 'LHOST') return localHost(view);
        // A module that runs inside a session: the player picks the session, as in the real tool
        if (o.name !== 'SESSION' || isStepUp(m.finding, m.entry)) return o.value;
        return sessionForNeed(view, m);
    };
    return moduleOptions(m, mode).map(o => [o.name, value(o), o.required, o.description]);
}

export function showOptions(view, mode) {
    const m = selected(view, mode);
    // No module selected: the global options, then our note
    if (!m) return [...msfTable(GLOBAL_TITLE, [...GLOBAL_HEAD], GLOBAL_OPTIONS), note(SELECT_NOTE_TEXT)];
    const title = slots(OPTIONS_TITLE_TEXT, { module: m.module });
    return [...msfTable(title, OPTIONS_HEAD, optionRows(view, m, mode), { underline: false }), [span('')], [span(OPTIONS_HINT_TEXT)], [span('')]];
}

export function jobs() {
    return [[span(JOBS_TITLE, 'head')], [span('='.repeat(JOBS_TITLE.length), 'head')], [span('')], [span(NO_JOBS_TEXT)]];
}

export function version() {
    return VERSION_LINES.map(text => [span(text)]);
}

/**
 * `sessions`: `Active sessions` and the real tool's columns `Id Name Type Information Connection`, numbered as
 * `set SESSION` and `sessions -i` read them (terminal-grammar.js `numberedSessions`). A session kept through an outage
 * keeps its row and number, with our note under the table saying it is not responding, so nobody thinks it was lost.
 */
export function sessions(view) {
    const listed = numberedSessions(view);
    const rows = listed.map(({ row, number, kept }) => {
        const address = hostAddress(view, row);
        const name = hostDnsName(view, row) || address;
        // Panels name the account only on an open row; a locked one shows the badge
        const open = !kept && sessionShown(row) === 'open';
        const who = kept ? str(row.heldAs) : (open ? sessionWho(row.session) : HOST_LOCKED_LABEL);
        const tag = open ? tagBeside(who, row.session) : '';
        let system = 'linux';
        try { system = systemFor(row); } catch (e) { system = 'linux'; }
        return [
            number, '', SESSION_TYPES[system] || SESSION_TYPES.linux,
            // Connection: the machine's address alone (the player's own address is not listed here)
            slots(SESSION_INFO_TEXT, { who, host: name }) + (tag ? ` (${tag})` : ''), address
        ];
    });
    const notes = listed.filter(e => e.kept).map(e => note(slots(SESSION_KEPT_NOTE, { n: String(e.number), host: hostAddress(view, e.row) })));
    // On a narrow log each session takes two lines: Id, Name, Type; then Information and Connection, set in
    return [...msfTable(SESSIONS_TITLE, [...SESSIONS_HEAD], rows, { empty: NO_SESSIONS_TEXT, breakAt: SESSIONS_HEAD.indexOf('Information') }), ...notes];
}

// ---------------------------------------------------------------------------------------------
// The database listings: hosts, services, vulns, creds. Each lists only what the (masked) view
// already holds, in the real tool's layout (a title, its underline, a table with a dashed rule),
// with a few short columns so a phone shows a row on one line. An empty one says what to do next.
// ---------------------------------------------------------------------------------------------

const isObj = (o) => o !== null && typeof o === 'object';
const plainRows = (list) => (Array.isArray(list) ? list : []).filter(r => isObj(r) && typeof r.id === 'string' && r.id !== '');

/**
 * Every host row the view lists, once each, in view order (own network first, then the others). `withDown` adds,
 * after them, the rows of a block with no route (the map still draws them, marked down); `hosts` only.
 */
function foundRows(view, { withDown = false } = {}) {
    const v = isObj(view) ? view : {};
    const out = [];
    const add = (r) => { if (!out.some(x => x.id === r.id)) out.push(r); };
    const blocks = (Array.isArray(v.networks) ? v.networks : []).filter(isObj);
    for (const r of plainRows(v.hosts)) add(r);
    for (const b of blocks) if (b.route !== 'down') for (const r of plainRows(b.hosts)) add(r);
    if (withDown) for (const b of blocks) if (b.route === 'down') for (const r of plainRows(b.hosts)) add(r);
    return out.filter(r => isHostRow(r));
}

/** Whether the view holds a network with no route. */
const hasDownBlock = (view) => (Array.isArray(view?.networks) ? view.networks : []).some(b => isObj(b) && b.route === 'down');

/** Whether a listed row sits behind a link that is not responding (a link whose PC is off). */
const linkDown = (row) => typeof row?.via === 'string' && row.responding === false;

/**
 * The listing in the real tool's layout (msf-table.js): a blank line, the title, underlined, a blank line, the indented
 * table with its dashed rule. `under[i]`, when set, is a line printed under row i.
 */
function listing(key, head, rows, under = []) {
    // A narrow log puts a host's info and comments on its second line, under their own heads
    const at = key === 'hosts' ? head.findIndex(h => h === 'info' || h === 'comments') : -1;
    const lines = msfTable(LIST_TITLES[key], head, rows, at > 0 ? { breakAt: at } : {});
    // blank, title, rule, blank, head, dashes | rows | blank
    const top = lines.slice(0, 6);
    const body = lines.slice(6, -1);
    // `under[i]`: the lines that go under row i
    return [...top, ...body.flatMap((l, i) => [l, ...(under[i] || [])]), ...lines.slice(-1)];
}

const empty = (key, text) => msfTable(LIST_TITLES[key], [], [], { empty: text });

/**
 * A found host's state as Panels show it on its row (`downState` in view-controls.js, which a generator may not
 * import; a test compares the two): powered down, a kept session, remote sign-in off, or a locked session.
 */
export function hostState(row, { inDownBlock = false } = {}) {
    if (linkDown(row)) return [DOWN_TAG, linkOffText(row.sourceHost)];
    if (typeof row?.via !== 'string' && (inDownBlock || row?.route === 'down')) {
        return [DOWN_TAG, NO_ROUTE_TEXT, ...(row?.heldAs ? [sessionKeptText(String(row.heldAs))] : [])];
    }
    if (row?.responding === false) return [POWERED_DOWN_TAG, ...(row.heldAs ? [sessionKeptText(String(row.heldAs))] : [])];
    const out = row?.kind === 'pc' && row.remoteSignIn === false ? [REMOTE_OFF_TEXT] : [];
    if (sessionShown(row) === 'locked') out.push(HOST_LOCKED_LABEL);
    return out;
}

/** The account Panels name on an open row (`Sam admin`), else ''. A locked or powered-down row names none. */
export function hostAccount(row) {
    if (row?.responding === false || sessionShown(row) !== 'open') return '';
    const who = sessionWho(row.session);
    const tag = who ? tagBeside(who, row.session) : '';
    return who ? [who, tag].filter(Boolean).join(' ') : '';
}

/** The search word as `-S` gives it, lower case; '' matches every row. Plain text, never a pattern. */
const searchWord = (opts) => str(isObj(opts) ? opts.search : '').trim().toLowerCase();
const searchHit = (cells, word) => !word || cells.some(c => str(c).toLowerCase().includes(word));
/** Whether a port is inside one of `-p`'s `[low, high]` pairs; no pairs, every port. */
function inPorts(port, ranges) {
    if (!Array.isArray(ranges) || !ranges.length) return true;
    const n = Number(port);
    return Number.isInteger(n) && ranges.some(p => Array.isArray(p) && n >= p[0] && n <= p[1]);
}

/**
 * Every found host as `{ row, down, cells }`, cells in HOSTS_HEAD order; then the rows of a network with no route,
 * which show only what the map shows (no account), as down. `down`: it sits behind a link that is not responding.
 */
function hostEntries(view) {
    const up = new Set(foundRows(view).map(r => r.id));
    return foundRows(view, { withDown: true }).map(r => {
        const inDownBlock = !up.has(r.id);
        const dns = hostDnsName(view, r);
        const own = typeof r.name === 'string' && r.name.trim() && r.name !== dns ? r.name.trim() : '';
        const account = inDownBlock ? '' : hostAccount(r);
        const comments = [own, r.headless === true ? NO_SCREEN_TEXT : '', account ? HOST_ACCOUNT_TEXT.replace('<who>', () => account) : ''].filter(Boolean).join('; ');
        const cells = [hostAddress(view, r), dns, PURPOSES[r.kind] || 'device', hostState(r, { inDownBlock }).join('; '), comments];
        return { row: r, down: inDownBlock || linkDown(r), cells };
    });
}

/**
 * A service's info cell: product and version, then the served banner, as the real tool's info column reads. A banner
 * that already holds the product and version stands alone.
 */
function serviceInfo(s, cli) {
    const pv = [clipField(s.product), clipField(s.version)].filter(Boolean).join(' ');
    const banner = str(cli.banner).trim();
    if (!banner) return pv;
    return pv && !banner.includes(pv) ? `${pv} ${banner}` : banner;
}

/** Every listed service as `{ row, port, cells }`, cells in SERVICES_HEAD order. */
function serviceEntries(view) {
    const out = [];
    for (const r of foundRows(view)) {
        const raw = Array.isArray(r.services) ? r.services : [];
        for (const s of rowServices(r)) {
            const cli = serviceCli(raw.find(x => x && x.name === s.name) || s);
            out.push({ row: r, down: linkDown(r), port: s.port, cells: [hostAddress(view, r), str(s.port ?? ''), cli.protocol, cli.service || s.name, serviceInfo(s, cli)] });
        }
    }
    return out;
}

/** The entries `hosts`/`services` keep for `-S` (and `-p` for services). */
function matching(key, view, opts) {
    const word = searchWord(opts);
    // `-u`: only what answers now (a row behind a link that is not responding is left out)
    const up = (e) => !(isObj(opts) && opts.up === true && e.down);
    if (key === 'services') return serviceEntries(view).filter(e => up(e) && inPorts(e.port, opts?.ports) && inNames(e.cells[3], opts?.names) && searchHit(e.cells, word));
    return hostEntries(view).filter(e => up(e) && searchHit(e.cells, word));
}

/** Whether a service name is one of `-s`'s names; no names, every service. */
function inNames(name, names) {
    if (!Array.isArray(names) || !names.length) return true;
    return names.includes(str(name).toLowerCase());
}

// ---------------------------------------------------------------------------------------------
// What hosts and services have shown, kept as the real framework keeps its database
// ---------------------------------------------------------------------------------------------

/**
 * Per game, this page session only (module memory, no storage, nothing sent): the hosts and services rows the view
 * has shown, by row id, as they read when last shown. A row the view shows again replaces its memory. A kept row is
 * listing only: no target, completion, offer, RHOSTS pick or count reads it. With no game id nothing is kept.
 */
const LISTED_MEMORY = new Map();

/** The kept rows of game `game` (a string the caller reads from the page; none, nothing is kept). */
function memoryNow(game) {
    if (typeof game !== 'string' || game === '') return null;
    if (!LISTED_MEMORY.has(game)) LISTED_MEMORY.set(game, { hosts: new Map(), services: new Map() });
    return LISTED_MEMORY.get(game);
}

/** Keep what the view shows now: every found host's cells, and the services of every host it lists services for. */
export function rememberListed(view, game) {
    const mem = memoryNow(game);
    if (!mem || !isObj(view)) return;
    try {
        for (const e of hostEntries(view)) mem.hosts.set(e.row.id, e.cells.slice());
        const byRow = new Map();
        for (const e of serviceEntries(view)) {
            if (!byRow.has(e.row.id)) byRow.set(e.row.id, []);
            byRow.get(e.row.id).push({ port: e.port, cells: e.cells.slice() });
        }
        for (const [id, list] of byRow) mem.services.set(id, list);
    } catch (e) { /* a view the listing can't read keeps the memory as it was */ }
}

/**
 * Kept rows the view does not show now, in the order first seen: `[{ id, cells, port? }]`. A host that still answers
 * has no kept services: what it offers now is the whole list.
 */
function keptRows(key, view, game) {
    const mem = memoryNow(game);
    if (!mem) return [];
    const shown = new Set(hostEntries(view).filter(e => key === 'hosts' || !e.down).map(e => e.row.id));
    if (key === 'services') for (const e of serviceEntries(view)) shown.add(e.row.id);
    if (key === 'hosts') return [...mem.hosts].filter(([id]) => !shown.has(id)).map(([id, cells]) => ({ id, cells }));
    return [...mem.services].filter(([id]) => !shown.has(id)).flatMap(([id, list]) => list.map(x => ({ id, port: x.port, cells: x.cells })));
}

/** Forget every game's kept rows (tests). */
export function forgetListed() {
    LISTED_MEMORY.clear();
}

/**
 * `hosts [-c <columns>] [-S <word>]`: every found host, as `address name purpose info comments`: its state in info, its
 * own name, `no screen` for a headless one and its account in comments. A filter that keeps nothing prints the empty table, as the real tool does.
 */
export function hosts(view, opts = {}) {
    rememberListed(view, opts?.game);
    const kept = keptRows('hosts', view, opts?.game);
    if (!hostEntries(view).length && !kept.length) return empty('hosts', hasDownBlock(view) ? HOSTS_LINK_DOWN_TEXT : HOSTS_EMPTY_TEXT);
    const picked = Array.isArray(opts?.columns) ? HOSTS_HEAD.map((c, i) => i).filter(i => opts.columns.includes(HOSTS_HEAD[i])) : [];
    const cols = picked.length ? picked : HOSTS_HEAD.map((c, i) => i);
    const word = searchWord(opts);
    // A kept row is from an earlier scan: `-u` (only hosts that are up now) leaves it out
    const earlier = opts?.up === true ? [] : kept.filter(k => searchHit(k.cells, word));
    const rows = [...matching('hosts', view, opts), ...earlier].map(e => cols.map(i => e.cells[i]));
    return withEarlierNote(listing('hosts', cols.map(i => HOSTS_HEAD[i]), rows), earlier.length > 0);
}

/** `services [-p <ports>] [-S <word>]`: the services of each scanned host, as `host port proto name info`. */
export function services(view, opts = {}) {
    rememberListed(view, opts?.game);
    const kept = keptRows('services', view, opts?.game);
    if (!serviceEntries(view).length && !kept.length) return empty('services', SERVICES_EMPTY_TEXT);
    const word = searchWord(opts);
    const earlier = opts?.up === true ? [] : kept.filter(k => inPorts(k.port, opts?.ports) && inNames(k.cells[3], opts?.names) && searchHit(k.cells, word));
    return withEarlierNote(listing('services', SERVICES_HEAD, [...matching('services', view, opts), ...earlier].map(e => e.cells)), earlier.length > 0);
}

/** A listing with kept rows in it ends with our one note saying where they come from. */
const withEarlierNote = (lines, any) => (any ? [...lines, note(EARLIER_SCAN_TEXT)] : lines);

/**
 * `hosts -R` / `services -R`: the one address the listing matched, for the renderer to set as `set RHOSTS` does
 * (nothing is sent). `{ address, lines }`: address null, with a note saying why, when nothing matched, when several
 * did (a module here takes one target), or when the one match sits behind a link that is not responding. Kept rows
 * that match the filter are named in a note and never set.
 */
export function rhostsPick(view, key, opts = {}) {
    const found = [];
    for (const e of matching(key === 'services' ? 'services' : 'hosts', view, opts)) {
        if (e.cells[0] && !found.some(x => x.address === e.cells[0])) found.push({ address: e.cells[0], down: e.down });
    }
    const word = searchWord(opts);
    const kind = key === 'services' ? 'services' : 'hosts';
    // Kept rows pass the same -p, -s and search words as live ones; `-u` keeps none (none answers now), and an address
    // a host that is up now holds is never called unreachable
    const live = new Set(hostEntries(view).filter(e => !e.down).map(e => e.cells[0]));
    const out = opts?.up === true ? [] : [...new Set(keptRows(kind, view, opts?.game)
        .filter(k => (kind === 'hosts' || (inPorts(k.port, opts?.ports) && inNames(k.cells[3], opts?.names))) && searchHit(k.cells, word))
        .map(k => k.cells[0])
        .filter(a => a && !live.has(a) && !found.some(x => x.address === a)))];
    const left = out.length ? [note(RHOSTS_LEFT_TEXT.replace('<list>', () => out.join(', ')))] : [];
    const unset = (text) => ({ address: null, lines: [note(text), ...left] });
    if (!found.length) return left.length ? { address: null, lines: [...left, note(RHOSTS_KEPT_ONLY_TEXT)] } : unset(RHOSTS_NONE_TEXT);
    if (found.length > 1) return unset(RHOSTS_MANY_TEXT.replace('<list>', () => found.map(x => x.address).join(', ')));
    if (found[0].down) return unset(RHOSTS_DOWN_TEXT.replace('<host>', () => found[0].address));
    return { address: found[0].address, lines: left };
}

/** The class, beside note, of a reference id's span: kept whole on a narrow log (network-console.css). */
export const ID_CLASS = 'network-term-id';

/**
 * `vulns`: each finding listed so far, as `host name status`, then one line with what it is (its class word as the
 * scan shows it, so a masked one stays masked) and its reference id. The reference is the one `info` shows; it says
 * nothing about which attack fits.
 */
export function vulns(view) {
    const advisory = advisoryOf(view);
    const rows = [];
    for (const r of foundRows(view)) {
        const list = Array.isArray(r.services) ? r.services : [];
        for (const f of rowFindings(r)) {
            const service = list.find(s => s && s.name === f.service) || { name: f.service };
            const port = service.port ?? '';
            const what = `${findingClassWord(view, f) || WEAKNESS_TEXT} on ${f.local === true ? LOCAL_WHERE : str(clipField(service.label) || service.name)}`;
            const ref = findingCli(f, service, advisory).advisories[0];
            // A finding on the machine itself is on no service: Panels' sentence says what it is
            const said = f.local === true ? str(findingSummary(f)) : '';
            rows.push({ cells: [addressed(view, r, port), str(f.alias ?? f.id), statusWord(f.status || 'unconfirmed')], what, ref, said });
        }
    }
    if (!rows.length) return empty('vulns', VULNS_EMPTY_TEXT);
    // Under each row, in our note class: what it is and its reference id, in line with the row's cells. The id's span
    // is also ID_CLASS, so a narrow log moves it down whole rather than break it at a hyphen
    const under = rows.map(x => [
        [span(`     ${x.what}`, 'note'), ...(x.ref ? [span(`  ${str(x.ref)}`, `note ${ID_CLASS}`)] : [])],
        ...(x.said ? [[span(`     ${x.said}`, 'note')]] : [])
    ]);
    return listing('vulns', VULNS_HEAD, rows.map(x => x.cells), under);
}

/** What `creds` prints while the store is read. */
export function credsLoading() { return [note(CREDS_LOADING_TEXT)]; }

/**
 * `creds`: the passwords the player holds, as the Captured passwords list has them (`rows` of `{ owner, source,
 * where }`; any `value` is ignored), each with the same mask for its secret. `rows` null: the read failed.
 * `hashes`: how many captured hashes are held and not cracked; a count above 0 adds one note saying so.
 */
export function creds(rows, hashes = 0) {
    const n = Number.isInteger(hashes) && hashes > 0 ? hashes : 0;
    const tail = n ? [note(n === 1 ? HASHES_ONE_TEXT : HASHES_MANY_TEXT.replace('<n>', () => String(n))), note(HASHES_WAY_TEXT)] : [];
    if (rows === null || rows === undefined) return [lineOf(span('[-]', 'bad'), span(` ${CREDS_FAILED_TEXT}`)), ...tail];
    const list = (Array.isArray(rows) ? rows : []).filter(isObj).map(r => [
        str(r.owner) || '-', MASKED_SECRET, ORIGINS[r.source] || 'found', str(r.where).slice(0, WHERE_MAX)
    ]);
    return [...(list.length ? listing('creds', CREDS_HEAD, list) : empty('creds', CREDS_EMPTY_TEXT)), ...tail];
}

/** The prompt mark for a mode: `$`, `msf >` or `msf <type>(<rest of the path>) >`, e.g. `msf exploit(multi/http/x) >`. */
export function promptMark(mode, view) {
    if (mode?.prompt !== 'msf') return '$';
    const m = moduleOf(view, mode);
    if (!m) return 'msf >';
    const path = str(m.module);
    const cut = path.indexOf('/');
    return cut > 0 ? `msf ${path.slice(0, cut)}(${path.slice(cut + 1)}) >` : `msf exploit(${path}) >`;
}

/** The running lines of an attack, filled: all but the last before it runs, the last once it has worked. */
function runningLines(aim) {
    return (aim?.entry?.running || []).map(l => realismLine(l, aim, aim.values));
}

const bracketed = (text, fallback = 'note') => {
    const m = /^\[([*+-])\]\s?(.*)$/.exec(text);
    if (!m) return [span(text)];
    const cls = { '*': 'note', '+': 'ok', '-': 'bad' }[m[1]] || fallback;
    return lineOf(span(`[${m[1]}]`, cls), span(` ${m[2]}`));
};

/** The player's address, as the console shows it; '' when they have no network. */
const localHost = (view, env = null) => str(env?.book?.player || playerWord(view));

const slots = (template, values) => template.replace(/<(\w+)>/g, (all, key) => str(values[key]));
/** The aim of a run that reads like the real tool: a module with console text. Else it keeps the plain lines. */
const isFramework = (aim) => Boolean(aim?.m?.module && aim.entry);
/**
 * An attack for a network service aimed at a PC's own mistake (no service, port or product to name): none of that
 * attack's console lines are printed, only what was typed and the refusal.
 */
const strayOnLocal = (offer, aim) => offer?.action === 'use' && aim?.finding?.local === true && !aim.entry?.local;
const isAuxiliary = (module) => str(module).startsWith('auxiliary/');
const auxEnd = (module) => (isAuxiliary(module) ? AUX_END.map(l => bracketed(l)) : []);

/** The time a session opened, from the generators' `env`; '' with no clock. */
function stampOf(env) {
    const m = /^(\d{4}-\d\d-\d\d \d\d:\d\d)(:\d\d)?/.exec(str(env?.stamp || env?.when));
    return m ? `${m[1]}${m[2] || ':00'}` : '';
}

/** The one place the session line is built. */
function sessionLine(aim, number, view, env) {
    const lhost = localHost(view, env);
    const time = stampOf(env);
    return bracketed(slots(SESSION_TEXT, { n: number })
        + (lhost ? slots(SESSION_LINK_TEXT, { lhost, target: target(aim) }) : '')
        + (time ? slots(SESSION_AT_TEXT, { time }) : ''));
}

/** True for a run from a session held on the target (terminal-grammar.js `isStepUp`): its lines name that session. */
const fromSession = (offer, aim) => offer?.action === 'use' && Boolean(aim?.row?.session)
    && !strayOnLocal(offer, aim) && isStepUp(aim.finding, aim.entry);

/** The machine as a session's lines name it. */
const machineWord = (view, row) => hostDnsName(view, row) || hostAddress(view, row);

/** The account a step-up's admin session names: root on Linux. */
const adminWho = (row, session) => (systemFor(row) === 'windows' ? sessionWho(session) : 'root');
/** A step-up already has its session, so no line says a remote module is running. */
const remoteRunLine = (line) => /^\[\*\] \S+ - Running /.test(line);

/** What an attack prints as it is sent; a step-up (`stepUp`) has no handler and no remote running line. */
function startLines(offer, aim, view, env, stepUp = false) {
    if (strayOnLocal(offer, aim)) return [];
    // An attack with no realism entry still says it is running
    if (!aim.entry) return stepUp ? [] : [bracketed(`[*] ${target(aim)} - Running ${aim.m?.module || 'the attack'}`)];
    const lines = runningLines(aim).slice(0, -1).filter(l => !(stepUp && remoteRunLine(l)));
    const lhost = !stepUp && isFramework(aim) && !isAuxiliary(aim.m.module) ? localHost(view, env) : '';
    if (lhost) lines.unshift(slots(HANDLER_TEXT, { lhost }));
    return lines.map(l => bracketed(l));
}

export function started(offer, view, mode = null, env = null) {
    const aim = aimOf(offer, view, mode);
    if (!aim) return [];
    if (offer.action === 'confirm') {
        return [lineOf(span('[*]', 'note'), span(` ${target(aim)} - Checking whether ${str(aim.finding.alias)} is real`))];
    }
    if (offer.action !== 'use') return [];
    // A step-up names the session it runs in, read now: the answer replaces it
    if (fromSession(offer, aim)) {
        return [bracketed(slots(STEP_RUN_TEXT, {
            n: heldNumber(view, aim.row), who: sessionWho(aim.row.session), host: machineWord(view, aim.row)
        }))];
    }
    return startLines(offer, aim, view, env);
}

/** `check` with this finding's module selected at the msf prompt: that module, else null. */
function checkModule(view, mode, findingId) {
    const m = mode?.prompt === 'msf' && mode.module === findingId ? selected(view, mode) : null;
    return m?.module && m.entry ? m : null;
}

/** The aimed finding with the class the answer has just shown, so its words follow the number rule as it now stands. */
const kindNow = (aim, answered) => (answered?.class ? { ...aim.finding, class: answered.class } : aim.finding);

/**
 * `check` (and check again): real or not, in the framework's words when its module is selected. Once the finding has
 * worked (`env.workedBy`, the scene's record, or the view's), its met needs are not said again, as the listing and
 * Panels leave them out; which attack worked is not named here.
 */
function confirmResult(offer, answer, view, mode, env = null) {
    const aim = aimOf(offer, view);
    const f = answer.finding && typeof answer.finding === 'object' ? answer.finding : aim?.finding;
    if (!aim || !f || (f.status !== 'confirmed' && f.status !== 'false')) return [note(REQUEST_FAILED_TEXT)];
    const alias = str(f.alias ?? aim.finding.alias);
    const framework = checkModule(view, mode, aim.finding.id) !== null;
    if (f.status === 'false') {
        const why = findingText(kindNow(aim, f), falseReason(f), advisoryOf(view));
        const lines = framework
            ? [bracketed(slots(CHECK_SAFE_TEXT, { target: target(aim), reason: why }).trimEnd()), note(slots(NOT_REAL_TEXT, { f: alias }))]
            : [lineOf(span('[-]', 'bad'), span(` ${target(aim)} - ${alias} is not real.${why ? ` ${why}` : ''}`))];
        // The words both views say for a finding the check found false (ops-model refusalLine)
        lines.push(note(refusalLine({ success: false, reason: 'false_positive' }, view, aim.finding.id)));
        return lines;
    }
    const lines = framework
        ? [bracketed(slots(CHECK_VULNERABLE_TEXT, { target: target(aim) })), note(slots(REAL_TEXT, { f: alias }))]
        : [lineOf(span('[+]', 'ok'), span(` ${target(aim)} - ${alias} is real.`))];
    // With a module selected, what the check did not test. Typed `confirm`: no attack is chosen, so what was confirmed,
    // in the answer's words only (the view's are from before the test)
    const said = framework ? '' : str(findingText(kindNow(aim, f), findingSummary(f), advisoryOf(view)));
    if (framework) lines.push(note(CHECK_NOTE_TEXT));
    else if (said) lines.push(note(said));
    const worked = !!(workedOn(view, f, env?.workedBy) || workedOn(view, aim.finding, env?.workedBy));
    for (const need of findingNeeds(f)) if (needLine(need) && !(need.met && worked)) lines.push([span(`  ${needLine(need)}`, need.met ? 'ok' : 'bad')]);
    if (isFixed(f)) lines.push([span(`  ${FIXED_TEXT}`, 'note')]);
    return lines;
}

/** The session number of the session on `row`, as `sessions` lists it (a new one takes the next number). */
function sessionNumber(view, row) {
    return sessionNumberOf(view, row?.id ?? null);
}

function useSuccess(offer, answer, view, mode, env) {
    const aim = aimOf(offer, view, mode);
    const sentence = useResultText(answer, view, aim ? aim.row.id : null);
    const tag = answer.grant === 'session' && answer.session && typeof answer.session === 'object' ? tagBeside(sessionWho(answer.session), answer.session) : '';
    // Our own line, not the tool's: note class, no bracket
    const last = lineOf(...[sentence, ...accessWords(tag)].flatMap((t, i) => (i ? [span(' ', 'note'), span(t, 'note')] : [span(t, 'note')])));
    // Only a session takes a number: any other win leaves the count alone
    const number = aim && answer.grant === 'session' ? String(sessionNumber(view, aim.row)) : '';
    // The next step names the session's number, so a win stays at the prompt with the command that opens it
    const openNote = answer.grant === 'session' && aim && !entersByItself(mode) ? [note(openLine(hostAddress(view, aim.row), number, mode))] : [];
    const framework = isFramework(aim);
    const local = aim ? fromSession(offer, aim) : false;
    if (local && answer.grant === 'session' && answer.already !== true && answer.session?.access === 'admin') {
        const who = adminWho(aim.row, answer.session);
        return [bracketed(slots(STEP_ADMIN_TEXT, { n: number, who, host: machineWord(view, aim.row) })), ...openNote];
    }
    // Any other win of a step-up: today's lines, with the ones held back while it was out
    const held = local ? startLines(offer, aim, view, env, true) : [];
    // A repeat of a step-up whose admin session is already held: nothing opens
    const heldSession = answer.session && typeof answer.session === 'object' ? answer.session : aim?.row?.session;
    const alreadyAdmin = local && answer.already === true && answer.grant === 'session' && heldSession?.access === 'admin'
        ? [bracketed(slots(STEP_ALREADY_TEXT, { n: number, who: adminWho(aim.row, heldSession), host: machineWord(view, aim.row) }))] : null;
    // The server answers `already` only for an attack that fits and has won here before (the line above says so for admin)
    const again = answer.already === true && !alreadyAdmin ? [note(`${WORKED_HERE_TEXT}.`)] : [];
    // A framework run prints in full every time; a plain repeat reads the same sentence
    if (!aim || (answer.already === true && !framework)) return [...held, ...(alreadyAdmin || []), last, ...again, ...openNote];
    const values = { ...aim.values, session: number };
    const user = answer.session && typeof answer.session === 'object' ? (answer.session.username || '') : '';
    // The account the attack signed in as (USERNAME) stays the one named; an attack with none names the one it got
    if (user && !values.user) values.user = user;
    const running = runningLines({ ...aim, values });
    const success = (aim.entry?.success?.[answer.grant] || []).map(l => realismLine(l, aim, values));
    const sent = [...running.slice(-1).filter(l => !(local && remoteRunLine(l))),
        ...success.filter(l => !(alreadyAdmin && /session opened/i.test(l)))];
    const lines = [...held, ...sent.map(l => bracketed(l))];
    if (framework) {
        if (answer.grant === 'session') lines.push(...(alreadyAdmin || [sessionLine(aim, number, view, env)]));
        else if (!isAuxiliary(aim.m.module)) lines.push(bracketed(EXPLOIT_END_TEXT));
        lines.push(...auxEnd(aim.m.module));
    }
    lines.push(last, ...again);
    const next = Object.prototype.hasOwnProperty.call(SUCCESS_NEXT, answer.grant) ? SUCCESS_NEXT[answer.grant] : '';
    // Name the command that works on the session just opened, not a general "open it"
    if (answer.grant === 'session') lines.push(...openNote);
    else if (next) lines.push(note(next));
    return lines;
}

/** The line after a session opens: `sessions -i <n>` in the framework console, `open <host>` at the shell prompt. */
export function openLine(host, number, mode) {
    return mode?.prompt === 'msf'
        ? `Type sessions -i ${number} to use it.`
        : `Type open ${host} to use it.`;
}

/**
 * The sentence for a need the server says is unmet. Its kind decides the wording ("a session on X"), so when the
 * answer carries none it is taken from the finding's own need of the same label, as `check` lists it. So is an
 * administrator level (`level: 'admin'`), so run, check and the friendly view all say "an administrator session".
 */
function unmetNeed(need, ...findings) {
    const whole = wholeNeed(need, ...findings);
    return whole ? needLine(whole) : '';
}

/** The need with its kind and level filled in from the finding's own need, unmet; null when there is none. */
function wholeNeed(need, ...findings) {
    if (!need || typeof need !== 'object') return null;
    const label = need.label;
    let kind = typeof need.kind === 'string' && need.kind ? need.kind : '';
    let admin = need.level === 'admin';
    for (const f of findings) {
        if ((kind && admin) || !f || !Array.isArray(f.needs)) continue;
        const own = f.needs.find(n => n && typeof n === 'object' && String(n.label ?? '') === String(label ?? ''));
        if (!own) continue;
        if (!kind && typeof own.kind === 'string') kind = own.kind;
        // The level comes with the kind it belongs to: a finding's admin session need says "an administrator session"
        if (own.level === 'admin' && own.kind === kind) admin = true;
    }
    return { kind, label, met: false, ...(admin ? { level: 'admin' } : {}) };
}

/**
 * A run that failed, as the real tool says it, then our notes: why the card didn't fit where the page can say
 * (ops-model refusalLine), and what to try next. Nothing here names an attack that would work.
 */
function runFailure(aim, offer, answer, view) {
    const reason = typeof answer.reason === 'string' ? answer.reason : 'no_answer';
    const known = Object.prototype.hasOwnProperty.call(RUN_FAILURES, reason);
    const { code, message } = known ? RUN_FAILURES[reason] : UNKNOWN_RUN_FAILURE;
    const finding = answer.finding && typeof answer.finding === 'object' ? answer.finding : aim.finding;
    const { product, version, label, name } = aim.service;
    const values = {
        f: str(finding.alias ?? aim.finding.alias),
        p: [product, version].filter(Boolean).join(' ') || str(label || name),
        reason: findingText(kindNow(aim, finding), falseReason(finding), advisoryOf(view)),
        need: unmetNeed(answer.need, finding, aim.finding)
    };
    // A message that fills to nothing (no need label sent) falls back to the shared words, never a dangling " - "
    const text = slots(message, values).trim() || refusalText(reason);
    const aux = isAuxiliary(aim.m.module);
    const first = slots(aux ? AUX_FAIL_TEXT : EXPLOIT_FAIL_TEXT, { code, target: target(aim), message: text });
    const lines = [bracketed(first), ...(aux ? auxEnd(aim.m.module) : [bracketed(EXPLOIT_END_TEXT)])];
    const next = tryNextText(reason);
    const shared = sharedRefusal(offer, answer, view, finding, aim.finding);
    const why = next && shared.endsWith(next) ? shared.slice(0, -next.length).trim() : shared;
    // `why` quotes the finding's own summary, so its placeholder ids and dates are shown as everywhere else; a line the
    // tool's message already said (a need) is not said again
    const whyShown = findingText(kindNow(aim, finding), why, advisoryOf(view));
    // A false finding always gets the sentence both views say, whatever the tool's line was
    if ((reason === 'false_positive' || !why.startsWith(refusalText(reason))) && !(whyShown && text.includes(whyShown))) lines.push(note(whyShown));
    // `Run check first.` already says what to do next
    if (next && reason !== 'not_confirmed') lines.push(note(next));
    return lines;
}

/** The line both views share for a refusal, its need worded as `check` words it. */
function sharedRefusal(offer, answer, view, ...findings) {
    const need = wholeNeed(answer.need, ...findings);
    return refusalLine(need ? { ...answer, need } : answer, view, offer?.target);
}

/** A refusal: the attack's console line for the code (realism failures), then the line both views share, unless it says the same. */
function refusal(offer, answer, view, mode) {
    const aim = aimOf(offer, view, mode);
    if (offer?.action === 'use' && isFramework(aim) && !strayOnLocal(offer, aim)) return runFailure(aim, offer, answer, view);
    const shared = findingText(aim?.finding, sharedRefusal(offer, answer, view, answer.finding, aim?.finding), advisoryOf(view));
    if (strayOnLocal(offer, aim)) return [lineOf(span('[-]', 'bad'), span(` ${shared}`))];
    const reason = typeof answer.reason === 'string' ? answer.reason : 'no_answer';
    const table = aim?.entry?.failures || FAILURES;
    const template = Object.prototype.hasOwnProperty.call(table, reason) ? table[reason] : '';
    if (!template) return [lineOf(span('[-]', 'bad'), span(` ${shared}`))];
    const finding = answer.finding && typeof answer.finding === 'object' ? answer.finding : aim?.finding;
    const need = unmetNeed(answer.need, finding, aim?.finding);
    const values = { ...(aim?.values || {}), reason: findingText(aim?.finding ?? finding, falseReason(finding), advisoryOf(view)) || '', need };
    const own = aim ? realismLine(template, aim, values) : fillRealism(template, values);
    const lines = [bracketed(own)];
    // A need the tool's own line already said is not said again: only the try-next words are left of the shared line
    const next = tryNextText(reason);
    const head = next && shared.endsWith(next) ? shared.slice(0, -next.length).trim() : shared;
    const needSaid = reason === 'need_unmet' && head && own.includes(head);
    if (!own.includes(shared)) lines.push([span(needSaid ? next : shared, 'bad')]);
    return lines;
}

/** The refusal's lines with its try-next words replaced by the line both views say once nothing held fits. */
function sayNoneFit(lines, next) {
    return lines.map(line => line.map(s => (next && s.text.endsWith(next)
        ? { ...s, text: s.text.slice(0, -next.length) + NONE_FIT_TEXT } : s)));
}

export function result(offer, answer, view, mode = null, env = null) {
    if (answer === null || answer === undefined || typeof answer !== 'object') return [note(REQUEST_FAILED_TEXT)];
    if (answer.success === false) {
        if (offer?.action === 'use' || offer?.action === 'confirm') {
            const lines = refusal(offer, answer, view, mode);
            return env?.noneFit ? sayNoneFit(lines, tryNextText(answer.reason)) : lines;
        }
        return [lineOf(span('[-]', 'bad'), span(` ${refusalLine(answer, view, offer?.target)}`))];
    }
    if (offer?.action === 'confirm') return confirmResult(offer, answer, view, mode, env);
    if (offer?.action === 'use') return useSuccess(offer, answer, view, mode, env);
    return [];
}
