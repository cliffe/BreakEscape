/**
 * CLI DEFAULTS (Ops S6 unit 06)
 * =============================
 * What the Terminal prints for a service or a finding when the server sent no `cli` fields for
 * it. A served field is used as it is; a default is built only for a field that is missing.
 * Pure: imports only ops-model.js and realism/advisory.js, touches no DOM and reads no global.
 */
import { classWord } from '../ops-model.js';
import { advisoryId, disclosureDate } from '../realism/advisory.js';

const text = (v) => (typeof v === 'string' && v !== '' ? v : null);
const word = (v) => String(v ?? '');
const underscored = (v) => word(v).replace(/-/g, '_');
const dashed = (v) => word(v).replace(/_/g, '-');

/** `{ protocol, service, banner? }` from the service's `cli`, else `tcp`, the service's name, no banner. */
export function serviceCli(service) {
    const cli = service && typeof service.cli === 'object' && service.cli !== null ? service.cli : {};
    const out = {
        protocol: text(cli.protocol) ?? 'tcp',
        service: text(cli.service) ?? word(service?.name)
    };
    const banner = text(cli.banner);
    if (banner !== null) out.banner = banner;
    return out;
}

/**
 * `{ title, module, script, advisories, disclosure, output? }` from the finding's `cli`, else the defaults. A finding
 * with no served advisories gets one fictional id seeded from its id (realism/advisory.js), so the scan report and the
 * console's module references always name the same one; the disclosure date goes with it.
 */
export function findingCli(finding, service) {
    const cli = finding && typeof finding.cli === 'object' && finding.cli !== null ? finding.cli : {};
    const serviceWord = word(service?.name ?? finding?.service);
    const serviceName = word(service?.label || service?.name || finding?.service);
    const cls = word(finding?.class);
    const alias = word(finding?.alias ?? finding?.id);
    // kindHidden (ops-model.js maskKinds): words that don't name the class
    const hidden = finding?.kindHidden === true;
    const out = {
        title: text(cli.title) ?? `${(!hidden && classWord(finding?.class)) || 'Possible weakness'} on ${serviceName}`,
        module: text(cli.module) ?? `auxiliary/scanner/${underscored(serviceWord)}/${hidden ? 'check' : cls}_${alias}`,
        script: text(cli.script) ?? `${serviceWord}-${hidden ? 'check' : dashed(cls)}`
    };
    const seed = finding?.id ?? alias;
    out.advisories = Array.isArray(cli.advisories) ? cli.advisories.slice() : [advisoryId(seed)];
    out.disclosure = dateFor(out.advisories[0], seed);
    if (Array.isArray(cli.output)) out.output = cli.output.map(withoutYearZero).filter(l => l !== null);
    return out;
}

/** A written output line with no year-0000 date: the date and its `Disclosed:` label go; null when nothing is left. */
function withoutYearZero(line) {
    const written = String(line ?? '');
    const cut = written.replace(/(?:\bDisclos(?:ed|ure(?: date)?)\s*:?\s*)?\b0000-\d\d-\d\d\b/gi, '');
    if (cut === written) return line;
    return cut.trim() ? cut.trimEnd() : null;
}

/** A date in the advisory's own year; a year-0000 id (fictional) takes the seeded date; '' for any other written id that names no year. */
function dateFor(advisory, seed) {
    const date = disclosureDate(seed);
    if (advisory === advisoryId(seed) || /^CVE-0000-\d+$/i.test(word(advisory))) return date;
    const year = /(?:^|\D)((?:19|20)\d\d)-/.exec(word(advisory));
    return year ? `${year[1]}${date.slice(4)}` : '';
}

/** The address a command names for a host row: its `address`, else its id. */
export function hostTarget(row) {
    return text(row?.address) ?? word(row?.id);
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
