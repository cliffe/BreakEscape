/**
 * CLI DEFAULTS (Ops S6 unit 06)
 * =============================
 * What the Terminal prints for a service or a finding when the server sent no `cli` fields for
 * it. A served field is used as it is; a default is built only for a field that is missing.
 * Pure: imports only ops-model.js and realism/advisory.js, touches no DOM and reads no global.
 */
import { classWord } from '../ops-model.js';
import { shownId, seedNumber, disclosureDate, datedInYear, isPlaceholder, showText, showOwnText, dropIds } from '../realism/advisory.js';

// For the grammar's search, which reads advisory helpers through this module
export { typedNumber, shownNumber } from '../realism/advisory.js';

const text = (v) => (typeof v === 'string' && v !== '' ? v : null);
const word = (v) => String(v ?? '');
const underscored = (v) => word(v).replace(/-/g, '_');
const dashed = (v) => word(v).replace(/_/g, '-');

/** `{ protocol, service, banner? }` from the service's `cli`, else `tcp`, the service's name, no banner. */
export function serviceCli(service) {
    const cli = service && typeof service.cli === 'object' && service.cli !== null ? service.cli : {};
    const out = {
        protocol: text(cli.protocol) ?? 'tcp',
        service: text(cli.service) ?? serviceWord(service?.name)
    };
    const banner = text(cli.banner);
    if (banner !== null) out.banner = banner;
    return out;
}

export { showText };

/**
 * Whether a finding shows an advisory number: only a software flaw (`unpatched`) whose kind is shown. A setting mistake
 * or a password problem is no CVE; a hidden finding has no class here (ops-model.js maskKinds), whatever it really is.
 */
export function hasAdvisory(finding) {
    return finding?.class === 'unpatched';
}

/** Written words that are no one finding's own (an attack card's summary) as the screen shows them beside `finding`. */
export function wordsBeside(finding, words, day) {
    return showText(hasAdvisory(finding) ? words : dropIds(words), day);
}

/**
 * A finding's written advisories (null with none), else the one seeded id it is shown with, and its disclosure date.
 * A finding with no number has `[]` and `''`, whatever the mission wrote.
 */
function idOf(finding, advisory) {
    if (!hasAdvisory(finding)) return { numbered: false, written: [], id: null, disclosure: '' };
    const cli = finding && typeof finding.cli === 'object' && finding.cli !== null ? finding.cli : {};
    const day = advisory?.day;
    const seed = finding?.id ?? word(finding?.alias ?? finding?.id);
    const written = Array.isArray(cli.advisories) ? cli.advisories.slice() : null;
    const saved = advisory?.numbers && typeof finding?.id === 'string' ? advisory.numbers[finding.id] : undefined;
    const number = typeof saved === 'string' && /^\d{5}$/.test(saved) ? saved : seedNumber(seed);
    return { numbered: true, written, id: written ? null : shownId(number, day), disclosure: dateFor(written ? written[0] : null, seed, day) };
}

/**
 * A finding's own words (summary, reason it is false) as the screen shows them: with no written advisories, every
 * placeholder id and date in them is the finding's one shown id and date. Pass the finding as the view holds it.
 */
export function findingText(finding, words, advisory = null) {
    const { numbered, written, id, disclosure } = idOf(finding, advisory);
    if (!numbered) return showText(dropIds(words), advisory?.day);
    return written ? showText(words, advisory?.day) : showOwnText(words, id, disclosure, advisory?.day);
}

/** Where a mistake in a machine's own settings is, in place of a service's name. */
export const LOCAL_WHERE = 'this machine';

/**
 * `{ title, module, script, advisories, disclosure, output? }` from the finding's `cli`, else the defaults. A numbered
 * finding (hasAdvisory) with no served advisories gets one fictional id seeded from its id (realism/advisory.js), so the
 * scan report and the console's module references always name the same one; the disclosure date goes with it. Any other
 * finding has `advisories: []`, `disclosure: ''` and no id or placeholder date left in its own words.
 * `advisory` is `{ day, numbers }` (terminal-addresses.js keeps it per game): the start day (`YYYY-MM-DD`) and the
 * number each finding id was first shown with. Without it the seeded number and FALLBACK_DAY stand.
 * Placeholder ids and dates a mission wrote (`CVE-0000-31416`, `0000-07-04`) are shown for the start day.
 */
export function findingCli(finding, service, advisory = null) {
    const cli = finding && typeof finding.cli === 'object' && finding.cli !== null ? finding.cli : {};
    const day = advisory?.day;
    const { numbered, written, id, disclosure } = idOf(finding, advisory);
    const own = (t) => (!numbered ? showText(dropIds(t), day) : written ? showText(t, day) : showOwnText(t, id, disclosure, day));
    // A field that was nothing but an id falls back to the default
    const ownField = (v) => { const t = text(v); return t === null ? null : text(own(t)); };
    const serviceWord = word(service?.name ?? finding?.service);
    // A mistake in the machine's own settings sits on no service: its internal name is never shown
    const serviceName = finding?.local === true ? LOCAL_WHERE : word(service?.label || service?.name || finding?.service);
    const cls = word(finding?.class);
    const alias = word(finding?.alias ?? finding?.id);
    // Words that don't name the class, while its kind is hidden. The masked view (ops-model.js maskKinds) takes the
    // class off a hidden finding; one whose kind the player has opened keeps it beside the server's kindHidden
    const hidden = finding?.kindHidden === true && !finding.class;
    const out = {
        title: ownField(cli.title) ?? `${(!hidden && classWord(finding?.class)) || 'Possible vulnerability'} on ${serviceName}`,
        module: ownField(cli.module) ?? `auxiliary/scanner/${underscored(serviceWord)}/${hidden ? 'check' : cls}_${alias}`,
        script: ownField(cli.script) ?? `${serviceWord}-${hidden ? 'check' : dashed(cls)}`
    };
    out.advisories = written ? written.map(a => showText(a, day)) : [id];
    out.disclosure = disclosure;
    if (Array.isArray(cli.output)) out.output = cli.output.map(l => [l, own(l)]).filter(([l, shown]) => l === '' || shown !== '').map(([, shown]) => shown);
    return out;
}

/** The disclosure date: the seeded one for a seeded or placeholder id; a written id's own year (capped); '' for a written id with no year. */
function dateFor(written, seed, day) {
    if (written === null || isPlaceholder(word(written))) return disclosureDate(seed, day);
    const year = /(?:^|\D)((?:19|20)\d\d)-/.exec(word(written));
    return year ? datedInYear(seed, Number(year[1]), day) : '';
}

// Only where the mission has an assistant: every other mission draws exactly as before
let naming = false;
export function nameHosts(on) { naming = on === true; }

/**
 * The word the player reads and types for a host. An id with an underscore is the mission's own
 * (`tm_pc_front`, which may also say what a thing is): the hostname is shown instead, else the name as
 * one word. Any other id is a plain word already.
 */
export function hostName(row) {
    return shownWord(row?.id, text(row?.host) ?? text(row?.name));
}

/** The same rule for anything with an id and a display name (a network, a technique). */
export function shownWord(id, name) {
    const own = word(id);
    if (!naming || !own.includes('_')) return own;
    const named = text(name);
    return named && !named.includes('_') ? named.trim().replace(/\s+/g, '-') : own;
}

/** The word for a network of a view when it has no range to show: by its block's name, else the view's own. */
export function networkWord(view, id) {
    const block = (Array.isArray(view?.networks) ? view.networks : []).find(b => b?.id === id);
    return shownWord(id, text(block?.name) ?? (view?.network?.id === id ? text(view?.network?.name) : null));
}

/** A service's name as a scan lists it: no underscores where the mission has an assistant. */
export function serviceWord(name) {
    return naming ? dashed(name) : word(name);
}

/** The address a command names for a host row: its `address`, else its word. */
export function hostTarget(row) {
    return text(row?.address) ?? hostName(row);
}

/** The number of addresses a CIDR range holds, from its prefix; 0 when there is no usable prefix. */
export function rangeSize(cidr) {
    const m = /\/(\d{1,2})\s*$/.exec(word(cidr));
    if (!m) return 0;
    const prefix = Number(m[1]);
    return prefix >= 0 && prefix <= 32 ? 2 ** (32 - prefix) : 0;
}

/**
 * Whether Panels name the account of a row's session: 'open' (the Open button names it), 'locked' (the Locked badge,
 * no name) or null (no session shown). Mirrors `hostAction` in view-controls.js, which a generator may not import.
 */
export function sessionShown(row) {
    if (row?.kind !== 'pc' || !row.session || typeof row.session !== 'object') return null;
    if (row.responding === false) return null;
    if (row.remoteSignIn === false && row.session.openHere !== true) return null;
    if (row.session.via === 'claim') return null;
    return row.session.locked ? 'locked' : 'open';
}
