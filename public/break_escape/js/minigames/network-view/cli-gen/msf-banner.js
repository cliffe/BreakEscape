/**
 * MSF BANNER
 * ==========
 * The framework console's start-up text: our own tip line, the Starting line, one of a few small drawings of our own
 * (drawing and tip picked by a seed),
 * then the version and count lines in the real tool's shape. The caller passes the counts. Pure:
 * no DOM, storage, clock or random source. A line is an array of spans `{ text, cls? }`.
 */

const ART = Object.freeze([
    Object.freeze([
        '          .-------------------------.',
        '          |  >_                     |',
        '          |     knock, knock...     |',
        '          |                         |',
        "          '------------.------------'",
        "                  _____|_____"
    ]),
    Object.freeze([
        '                     _|_',
        '                    |[_]|          .  -  ~',
        '                    /___\\    .  -  ~',
        '                    |   |',
        '                    | # |',
        '              ~~~~~~|___|~~~~~~~~~~~~~~~~~~'
    ]),
    Object.freeze([
        '                 /\\           /\\',
        '                /  \\_________/  \\',
        '                |   o       o   |',
        '                 \\      ^      /',
        "                  '.   ---   .'",
        "                    '-------'"
    ]),
    Object.freeze([
        '        [ ]---[ ]---[ ]         [ ]',
        '               |     |           |',
        '              [ ]   [ ]---[ ]---[*]',
        '               |                 |',
        '        [ ]---[ ]               [ ]'
    ])
]);

/** The number of drawings the seed picks from. */
export const ART_COUNT = ART.length;

const VERSION = 'metasploit v6.4.0-dev';
const VERSION_LEAD = '       =[ ';
const COUNT_LEAD = '+ -- --=[ ';
const INNER = 54; // the text column between the brackets: `]` sits at column 65, as in the recording
const COUNT_LINES = Object.freeze([
    Object.freeze(['exploits', 'auxiliary', 'payloads']),
    Object.freeze(['post', 'encoders', 'nops', 'evasion'])
]);
const TIP_LEAD = 'Metasploit tip: ';
// Our own tips, in the tool's tip line: console commands only, nothing about a particular machine or finding
const TIPS = Object.freeze([
    'Type search on its own to list every module you can use',
    'Use show options to see what a module needs before you run it',
    'Use check to test a finding before you use run on it',
    'Use sessions -i <n> to interact with a session you hold',
    'Use hosts and services to list what your scans have found'
]);
const STARTING_TEXT = '[*] Starting the Metasploit Framework console...';

/** The number of tips the seed picks from. */
export const TIP_COUNT = TIPS.length;

/**
 * The order of the banner's parts; the console prints its prompt after the last. Settled by BE0 from the
 * recording, but UNCONFIRMED: a live terminal shows the Starting line while it loads, before the art. A check on
 * the VM changes the order here, and only here.
 */
export const BANNER_ORDER = Object.freeze(['tip', 'starting', 'art', 'version']);

/** Every fixed string this module can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    ...ART.flat(), VERSION, VERSION_LEAD, COUNT_LEAD, ' - ', ']',
    ...COUNT_LINES.flat().map(k => `<n> ${k}`),
    STARTING_TEXT, ...TIPS.map(t => TIP_LEAD + t)
]);

/** A seed as a whole number: a number as it is, any other seed hashed. Same seed, same number. */
function seedNumber(seed) {
    if (Number.isInteger(seed)) return Math.abs(seed);
    let h = 2166136261;
    for (const c of String(seed ?? '')) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    return h;
}

const present = (n) => Number.isInteger(n) && n >= 0;
const boxed = (lead, text) => [{ text: `${lead}${text.padEnd(INNER)}]` }];
/** A count as the tool prints it: a comma between each group of three digits. */
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Each part of the banner as lines, with the blank lines it carries. */
const PARTS = Object.freeze({
    tip: (n) => [[{ text: TIP_LEAD + TIPS[n % TIPS.length] }]],
    starting: () => [[{ text: STARTING_TEXT }]],
    art: (n) => [[{ text: '' }], ...ART[n % ART.length].map(text => [{ text, cls: 'note' }]), [{ text: '' }]],
    version: (n, counts) => {
        const lines = [boxed(VERSION_LEAD, VERSION)];
        for (const keys of COUNT_LINES) {
            const parts = keys.filter(k => present(counts?.[k])).map(k => `${thousands(counts[k])} ${k}`);
            if (parts.length) lines.push(boxed(COUNT_LEAD, parts.join(' - ')));
        }
        lines.push([{ text: '' }]);
        return lines;
    }
});

/**
 * @param {number|string} seed picks the drawing and the tip
 * @param {{ exploits?, auxiliary?, post?, payloads?, encoders?, nops?, evasion?: number }} [counts]
 *   a missing count (or anything but a whole number from 0) is left out, and a line with no
 *   counts left is not printed
 */
export function banner(seed, counts = {}) {
    const n = seedNumber(seed);
    return BANNER_ORDER.flatMap(part => PARTS[part](n, counts));
}
