/**
 * ATTACK FIT (hack redesign, tmp/handover/release-0401/ATTACKS.md sections 4 and 5)
 * ===================================================================================
 *
 * Which held attacks are worth listing against a service: the client's display filter. Pure; no DOM.
 *
 * Two questions are kept apart:
 *   1. Is this attack relevant to this service? Decided here, from what the page already shows: the
 *      service (name, label, port, product, version, cli.service, cli.protocol) and the held card's
 *      own `worksOn`. It never reads a finding's class or family, so a Tough ("ask") game learns
 *      nothing new about which attack works.
 *   2. Will it work on this finding? Decided by the server, exactly as before.
 *
 * The rule that matters most: an attack that would work must never be filtered out. So:
 *   - a card the server lists in a finding's `fits` is always listed;
 *   - the product and version tests mirror the server's own match (NetworkModel.technique_matches?)
 *     exactly: where they say no, the server would say no too;
 *   - an unknown service kind, card class or card shape is relevant (fail open);
 *   - the kind table only drops a class where it cannot sensibly apply (sniffing sign-ins on a
 *     database port, say). test/js/attack-fit.test.mjs runs every class, family and kind through it.
 */

import { rowFindings, hintMode, techniqueList } from './ops-model.js';

/** The kinds of service the table knows. 'unknown' is relevant to every attack. */
export const SERVICE_KINDS = Object.freeze(['web', 'files', 'print', 'camera', 'remote', 'mail', 'db', 'router', 'pairing', 'pc', 'unknown']);

// Words in a service's cli.service, name, label or cli.protocol, tried in this order (first hit wins)
const KIND_WORDS = [
    ['pairing', /bluetooth|\bble\b|pairing|\bnfc\b/],
    ['camera', /camera|cctv|rtsp|\bnvr\b|\bdvr\b|recorder|webcam/],
    ['print', /print|\bipp\b|jetdirect|\blpd\b/],
    ['mail', /mail|smtp|imap|\bpop3?\b|exchange/],
    ['db', /sql|database|\bdb\b|mongo|redis|oracle|postgres/],
    ['files', /\bsmb\b|cifs|share|file|\bftp\b|\bsftp\b|\bnfs\b|samba|\bnas\b|tftp/],
    ['remote', /\brdp\b|remote|\bvnc\b|\bssh\b|telnet|terminal/],
    ['router', /router|gateway|\bsnmp\b|\bdns\b|firewall|wi-?fi|access point|modem/],
    ['web', /https?|\bweb\b|portal|forum|site|\bwww\b|intranet|wiki|blog|admin page/],
    ['pc', /workstation|desktop|sign-?in|login|logon/]
];

// Well-known ports, for a service whose words say nothing
const KIND_PORTS = {
    web: [80, 443, 8000, 8008, 8080, 8443, 8888],
    files: [20, 21, 69, 139, 445, 548, 2049],
    print: [515, 631, 9100],
    camera: [554, 8554, 37777],
    remote: [22, 23, 3389, 5900, 5901],
    mail: [25, 110, 143, 465, 587, 993, 995],
    db: [1433, 1521, 3306, 5432, 6379, 27017],
    router: [53, 161, 7547]
};

// Names, ports and protocols that carry sign-ins as plain text
const PLAIN_TEXT = /\bhttp\b(?!s)|^http$|telnet|\bftp\b|tftp|\bpop3?\b|\bimap\b|\bsmtp\b|\bsnmp\b|\brtsp\b|\bldap\b(?!s)|\bvnc\b/;
const PLAIN_PORTS = [21, 23, 69, 80, 110, 143, 161, 389, 554, 5900, 8080];

const str = (v) => (typeof v === 'string' ? v.toLowerCase() : '');
const words = (service) => {
    const s = service && typeof service === 'object' ? service : {};
    const cli = s.cli && typeof s.cli === 'object' ? s.cli : {};
    return [str(cli.service), str(s.name), str(s.label), str(cli.protocol)].filter(Boolean);
};
// A whole number, or a string of digits; the validator's Ruby copy reads ports the same way
const portOf = (service) => {
    const p = service?.port;
    if (Number.isInteger(p)) return p;
    return typeof p === 'string' && /^\d+$/.test(p) ? Number(p) : null;
};

/**
 * The kind of a scanned service: one of SERVICE_KINDS. From its words first, then its port; a
 * service on a sign-in PC row that says nothing else is 'pc'; else 'unknown'.
 */
export function serviceKind(service, row = null) {
    for (const text of words(service)) {
        for (const [kind, re] of KIND_WORDS) if (re.test(text)) return kind;
    }
    const port = portOf(service);
    if (port !== null) {
        for (const [kind, ports] of Object.entries(KIND_PORTS)) if (ports.includes(port)) return kind;
    }
    return row?.kind === 'pc' ? 'pc' : 'unknown';
}

/** Whether a service carries sign-ins as plain text, from its words or port. */
export function plainText(service) {
    if (words(service).some(t => PLAIN_TEXT.test(t))) return true;
    const port = portOf(service);
    return port !== null && PLAIN_PORTS.includes(port);
}

/**
 * The kinds each card class is relevant to. A class not listed is relevant everywhere. Default
 * logins, outdated software, unsafe settings and weak passwords turn up on anything with a sign-in,
 * so they stay broad; sniffing needs a service that sends sign-ins, and on a remote-desktop, database,
 * pairing or bare PC service only when the service itself is plain text (CLEARTEXT_IF_PLAIN).
 */
export const CLASS_KINDS = Object.freeze({
    default_creds: SERVICE_KINDS,
    unpatched: SERVICE_KINDS,
    misconfig: SERVICE_KINDS,
    weak_auth: SERVICE_KINDS,
    cleartext: Object.freeze(['web', 'files', 'print', 'camera', 'mail', 'router', 'unknown'])
});

/** Attacks that are never listed on a machine: people and the Page maker only (ATTACKS.md s4). */
export const NEVER_ON_MACHINES = Object.freeze(['fake_page', 'urgency', 'cover_story', 'borrowed_authority']);

/**
 * Whether a held card is worth listing against a service. `card` is the server's held-card row
 * (`{ worksOn: { class, product?, versions? } }`) or a technique-list entry with `raw`; `id` its
 * technique id; `fits` the server's fits list for the finding in question, when there is one.
 * Never reads a finding.
 */
export function relevant(id, card, service, row = null, fits = null) {
    if (Array.isArray(fits) && fits.includes(id)) return true;
    const works = card?.worksOn && typeof card.worksOn === 'object' ? card.worksOn : null;
    if (!works) return true;
    if (works.class === 'talk' || NEVER_ON_MACHINES.includes(id)) return false;
    // The server's own product and version tests: where these fail, so would the attack
    if (typeof works.product === 'string' && works.product !== (service?.product ?? undefined)) return false;
    if (Object.prototype.hasOwnProperty.call(works, 'versions')
        && !(Array.isArray(works.versions) && works.versions.includes(service?.version))) return false;
    const kind = serviceKind(service, row);
    if (kind === 'unknown') return true;
    // A published flaw needs something that says what is running
    if (works.class === 'unpatched' && !str(service?.product) && !str(service?.version)) return false;
    const kinds = CLASS_KINDS[works.class];
    if (!kinds) return true;
    if (kinds.includes(kind)) return true;
    return works.class === 'cleartext' && plainText(service);
}

const rawServices = (row) => (Array.isArray(row?.services) ? row.services.filter(s => s && typeof s === 'object' && typeof s.name === 'string') : []);
const rawCard = (view, id) => {
    const t = view?.techniques?.[id];
    return t && typeof t === 'object' ? t : null;
};

/** The held ids that are a usual fit for a finding's service, from its shown details and the cards only. */
function usualFor(view, row, finding) {
    const service = rawServices(row).find(s => s.name === finding?.service) || null;
    return techniqueList(view).map(t => t.id).filter(id => relevant(id, rawCard(view, id), service, row));
}

/** Whether the player holds attacks and none is a usual fit for this service: all of them are then listed. */
export function noUsualFit(view, row, finding) {
    return techniqueList(view).length > 0 && !usualFor(view, row, finding).length;
}

/**
 * The held technique ids to list against one finding: the usual fits for its service, plus any in its
 * `fits`. Where there is no usual fit, every held one, so the player is never left with nothing to try.
 */
export function attacksFor(view, row, finding) {
    const held = techniqueList(view).map(t => t.id);
    const usual = usualFor(view, row, finding);
    if (!usual.length) return held;
    const fits = Array.isArray(finding?.fits) ? finding.fits : [];
    return held.filter(id => usual.includes(id) || fits.includes(id));
}

/**
 * One machine's plan: its findings, each with the attacks worth listing, and the held attacks worth
 * listing anywhere on it, each with the findings it is listed for. `fits` (the server's) is carried
 * in show mode only, so an ask game's plan holds nothing the page did not already know.
 *   { findings: [{ id, alias, service, kind, attacks: [ids], missing? }],
 *     attacks: [{ id, name, summary, defence, findings: [ids], fits?: [ids] }] }
 */
export function hostPlan(view, row) {
    const show = hintMode(view) === 'show';
    const findings = rowFindings(row).map(f => {
        const entry = { id: f.id, alias: f.alias ?? '', service: f.service ?? '',
            kind: serviceKind(rawServices(row).find(s => s.name === f.service) || null, row), attacks: attacksFor(view, row, f) };
        // Show mode only, as the panels: an attack that works exists and the player does not hold it
        if (show && f.missing === true) entry.missing = true;
        return entry;
    });
    const all = rowFindings(row);
    const services = rawServices(row);
    const attacks = techniqueList(view).filter(t => findings.some(f => f.attacks.includes(t.id))
        || services.some(s => relevant(t.id, rawCard(view, t.id), s, row))).map(t => {
        const entry = { id: t.id, name: t.name, summary: t.summary, defence: t.defence ?? '', findings: findings.filter(f => f.attacks.includes(t.id)).map(f => f.id) };
        if (show) entry.fits = all.filter(f => Array.isArray(f.fits) && f.fits.includes(t.id)).map(f => f.id);
        return entry;
    });
    return { findings, attacks };
}
