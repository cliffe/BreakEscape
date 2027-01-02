/**
 * EXPLAIN THIS LINE
 * =================
 * One short sentence for a beginner about a line of console output, picked by the line's fixed wording.
 * `explain(line)` takes the line's spans (`{ text, cls? }`, as the log holds them) and returns a sentence,
 * or null when the line has none. Every sentence is a constant: nothing in it comes from, or changes with,
 * the machine, finding, account, address or progress, so it gives nothing away.
 *
 * A line the player typed (its first span is the prompt) is matched only by its prompt, never by what
 * was typed. The first rule that matches wins, so a narrow rule sits above a wide one.
 *
 * A rule on 'mark' ([*], [+], [-]) also needs the first span classed as the game classes its marks, so that
 * text echoed or read from a file is not taken for a tool's own line.
 *
 * Each rule lists the TEMPLATES entries (scanner-output, scanner-errors, framework-console, session-shell)
 * whose printed line it explains; test/js/console-explain.test.mjs holds every other entry with a reason.
 * Pure: no DOM, storage, clock or random source.
 */

/** The longest a sentence may be. */
export const EXPLAIN_MAX = 160;

/** Lines longer than this are left unexplained (nothing the tools print comes near it). */
const MAX_TEXT = 600;

/**
 * How much a kind of line is worth explaining, for choosing which line shows the "?" (terminal-log-lines.js).
 * By rule id only, never by a line's values. A rule not listed has 1.
 */
const WEIGHTS = Object.freeze({
    3: ['state-likely', 'state-vulnerable', 'state-not', 'state-fixed', 'fail-bad-config', 'fail-unreachable', 'fail-not-vulnerable',
        'fail-no-access', 'fail-no-target', 'fail-disconnected', 'fail-unknown', 'session-link', 'check-vulnerable', 'check-not',
        'host-down', 'denied', 'win-denied', 'step-run', 'step-admin', 'step-already'],
    2: ['port-filtered', 'port-open', 'head-version', 'head-plain', 'vuln-head', 'john-salted', 'john-nt', 'john-nomatch'],
    0: ['mac', 'service-info', 'risk', 'ids', 'mark-info', 'mark-good', 'mark-bad', 'prompt-user', 'prompt-root', 'background']
});
const weightOf = (id) => Number(Object.keys(WEIGHTS).find(w => WEIGHTS[w].includes(id)) ?? 1);
const rule = (id, re, text, templates = [], on = 'line') =>
    Object.freeze({ id, re, text, templates: Object.freeze(templates), on, weight: weightOf(id) });
/** The classes the game's own lines give a mark (or the whole line that starts with one). */
const MARK_CLASSES = Object.freeze(['note', 'ok', 'bad']);
const CODE = (code) => new RegExp(`^\\[-\\] Exploit aborted due to failure: ${code}: `);

export const RULES = Object.freeze([
    // ---- nmap
    rule('host-up', /^Host is up \([\d.]+s latency\)\.$/,
        'Host is up: the machine replied, and latency is how long the reply took in seconds, which says nothing about whether it can be attacked.',
        ['Host is up (', ' latency).']),
    rule('ignored', /^All \d+ scanned ports on .+ are in ignored states\.$/,
        'Ignored states: every port nmap tried was closed or filtered, so there was nothing open to list from here.',
        [' scanned ports on ', ' are in ignored states.']),
    rule('not-shown', /^Not shown: \d+ closed (tcp|udp) ports \(reset\)$/,
        'Not shown: nmap leaves closed ports out of the table to keep it short, and reset means the machine refused each one straight away.',
        ['Not shown: ', ' closed tcp ports (reset)']),
    rule('head-version', /^PORT\s+STATE\s+SERVICE\s+VERSION$/,
        'VERSION column: with -sV, nmap talks to each open port and names the program and its version from what comes back.',
        ['PORT STATE SERVICE VERSION']),
    rule('head-plain', /^PORT\s+STATE\s+SERVICE$/,
        "SERVICE column: without -sV this is only nmap's guess from the port number, so add -sV to ask the program itself.",
        ['PORT STATE SERVICE']),
    rule('port-open', /^\d+\/(tcp|udp)\s+open(\s|$)/,
        'Open: a program is listening on this port, so you can talk to it, and each open port is a possible way in.',
        ['open']),
    rule('port-closed', /^\d+\/(tcp|udp)\s+closed(\s|$)/,
        'Closed: nothing is listening on this port now, so there is nothing to attack here, but the reply shows the machine is up.',
        ['closed']),
    rule('port-filtered', /^\d+\/(tcp|udp)\s+filtered(\s|$)/,
        'Filtered: something, often a firewall, drops the probe without a reply, so the port may still be open to machines it trusts.',
        ['filtered', '3389/tcp']),
    rule('mac', /^MAC Address: ([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2} \(Unknown\)$/,
        "MAC address: the network card's hardware address, seen only on your own local network; Unknown means nmap could not match it to a maker.",
        ['MAC Address: ', ' (Unknown)']),
    rule('service-info', /^Service Info: (Host: .+; )?OS: /,
        "Service Info: the services' own replies gave away the machine's name or operating system, which tells you which attacks could fit.",
        ['Service Info: ', 'Host: ', '; ', 'OS: Windows; CPE: cpe:/o:microsoft:windows', 'OS: Linux; CPE: cpe:/o:linux:linux_kernel', 'OS: Unix']),
    rule('host-down', /^Note: Host seems down\. If it is really up, but blocking our ping probes, try -Pn$/,
        "Host seems down: nothing answered nmap's ping probes, so the machine may be off or set to ignore them; -Pn skips this check.",
        ['Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn']),
    rule('vuln-head', /^\|\s+VULNERABLE:$/,
        'VULNERABLE: a vuln script reported a possible vulnerability on this service, and the State line below says how sure it is.',
        ['VULNERABLE:']),
    rule('state-likely', /^\|\s+State: LIKELY VULNERABLE$/,
        'LIKELY VULNERABLE: the script matched something such as a version number but did not test it, so it may be a false positive.',
        ['LIKELY VULNERABLE', 'State: ']),
    rule('state-vulnerable', /^\|\s+State: VULNERABLE$/,
        'VULNERABLE: the vulnerability was tested and confirmed, not guessed from a version number, so an attack made for it should work.',
        ['VULNERABLE']),
    rule('state-not', /^\|\s+State: NOT VULNERABLE$/,
        'NOT VULNERABLE: a test showed this vulnerability is not there; if an earlier scan said LIKELY VULNERABLE, that was a false positive.',
        ['NOT VULNERABLE']),
    rule('state-fixed', /^\|\s+State: NOT VULNERABLE \(fixed\)$/,
        'NOT VULNERABLE (fixed): the vulnerability was real, but the service has been patched since, so attacks on it fail.',
        ['NOT VULNERABLE (fixed)']),
    rule('risk', /^\|\s+Risk factor: (High|Medium|Low)$/,
        "Risk factor: the script author's rating of how serious the vulnerability is, which helps you choose what to look at first.",
        ['Risk factor: ']),
    rule('ids', /^\|\s+IDs:\s/,
        'IDs: reference numbers for this vulnerability, where a CVE id is the public, shared name for a known vulnerability.',
        ['IDs:  ', '  CVE:', 'CVE:']),
    rule('handler', /^\[\*\] Started reverse TCP handler on \S+:\d+/,
        'Handler: your machine is now waiting on this address and port, so that the target can connect back to it.',
        ['[*] Started reverse TCP handler on <lhost>:4444 '], 'mark'),
    rule('session-link', /^\[\*\] Command shell session \d+ opened \(\S+:\d+ -> \S+\)/,
        "Session opened: the first address:port is your end and the second is the target's end; sessions -i and its number opens it later.",
        ['[*] Command shell session <n> opened', ' (<lhost>:4444 -> <target>)', ' at <time> +0000'], 'mark'),
    rule('session-closed', /^\[\*\] (\S+ - )?Command shell session \d+ closed\.\s+Reason: User exit$/,
        'Session closed: that connection to the target has ended, and User exit means you ended it yourself with exit.',
        ['[*] <address> - Command shell session <n> closed.  Reason: User exit', '[*] Command shell session <n> closed.  Reason: User exit'], 'mark'),
    rule('interaction', /^\[\*\] Starting interaction with \d+\.\.\.$/,
        'Starting interaction: what you type now runs on the target through the session, until you background it or exit.',
        ['[*] Starting interaction with <n>...'], 'mark'),
    rule('fail-bad-config', CODE('bad-config'),
        'bad-config: an option is wrong or missing, so the module stopped before trying; show options lists what it needs.',
        ['[-] Exploit aborted due to failure: <code>: <target> - <message>', 'bad-config'], 'mark'),
    rule('fail-unreachable', CODE('unreachable'),
        'unreachable: the module got no connection at all, so check the address and port in show options before you blame the module.',
        ['unreachable'], 'mark'),
    rule('fail-not-vulnerable', CODE('not-vulnerable'),
        'not-vulnerable: the module found the target lacks the vulnerability it needs, so it stopped without attacking.',
        ['not-vulnerable'], 'mark'),
    rule('fail-no-access', CODE('no-access'),
        'no-access: the module reached the service but was refused, often because it needs a login or rights it lacks.',
        ['no-access'], 'mark'),
    rule('fail-no-target', CODE('no-target'),
        'no-target: the module does not support this target, such as a different product or version.',
        ['no-target'], 'mark'),
    rule('fail-disconnected', CODE('disconnected'),
        'disconnected: the connection dropped partway through, so running it again may work.',
        ['disconnected'], 'mark'),
    rule('fail-unknown', CODE('unknown'),
        'unknown: Metasploit has no failure code for this, so the message after the dash gives the reason.',
        ['unknown'], 'mark'),
    rule('aux-done', /^\[\*\] Auxiliary module execution completed$/,
        'Auxiliary module: a module with no payload, such as a scanner; this line means it finished, not that it found anything.',
        ['[*] Auxiliary module execution completed'], 'mark'),
    rule('check-vulnerable', /^\[\+\] (.+ - )?The target is vulnerable\.$/,
        'The target is vulnerable: check tested the service without attacking it and found the vulnerability it looks for.',
        ['[+] <target> - The target is vulnerable.'], 'mark'),
    rule('check-not', /^\[[-*]\] (.+ - )?The target is not exploitable\./,
        'Not exploitable: a test found this target lacks the vulnerability the module looks for, so running the module here would fail.',
        ['[-] <target> - The target is not exploitable. <reason>', '[*] The target is not exploitable. <reason>',
            '[*] The target is not exploitable. That vulnerability has been fixed.'], 'mark'),
    rule('rhosts', /^RHOSTS\s+(\S+\s+)?yes\s+The target host\(s\)/,
        "RHOSTS: the remote host or hosts the module works on; Required yes means it won't run until this has a value."),
    rule('options-head', /^Name\s+Current Setting\s+Required\s+Description$/,
        "Required: yes means the module won't run until that option has a value; Current Setting is what it holds now, and set changes it.",
        ['Current Setting', 'Required']),
    rule('search-head', /^#\s+Name\s+Disclosure Date\s+Rank\s+Check\s+Description$/,
        "Rank: Metasploit's rating of how reliably each module works, from Excellent down to Manual; Check yes means it can test a target first.",
        ['Disclosure Date', 'Rank', 'Check', 'Excellent', 'Great', 'Good', 'Normal', 'Average', 'Low', 'Manual']),
    rule('sessions-head', /^Id\s+Name\s+Type\s+Information\s+Connection$/,
        'Sessions: each row is a session you hold, where sessions -i and its Id opens it and Type says which system it runs on.',
        ['Id', 'Type', 'Information', 'Connection', 'shell linux', 'shell windows']),
    rule('step-run', /^\[\*\] Running against session \d+ \(.+\)$/,
        'Running against session: the module works from inside a session you already hold on that machine, so it needs no address or port.',
        ['[*] Running against session <n> (<who> @ <host>)'], 'mark'),
    rule('step-admin', /^\[\+\] Session \d+ is now an admin session \(.+\)$/,
        'Admin session: the same machine, now with administrator rights. Going from an ordinary account to an admin one is called privilege escalation.',
        ['[+] Session <n> is now an admin session (<who> @ <host>)'], 'mark'),
    rule('step-already', /^\[\*\] Session \d+ is already an admin session \(.+\)$/,
        'Admin session: you already have administrator rights on that machine through this session, so running this again changes nothing.',
        ['[*] Session <n> is already an admin session (<who> @ <host>)'], 'mark'),
    // ---- john (cracker-console.js): its "Loaded" lines, and our note for a list that matched nothing
    rule('john-salted', /^Loaded 1 password hash \(sha512crypt, /,
        'Salt is random text mixed in before hashing, so the same password gives a different hash for each account and ready-made tables of hashes are no use.'),
    rule('john-nt', /^Loaded 1 password hash \(NT \[/,
        'These hashes have no salt: the same password always gives the same hash, and a computer can try guesses very quickly.'),
    rule('john-nomatch', /^No match$/,
        "A long, unusual password isn't on any list, and trying every combination takes far too long. That is what makes one hard to crack.",
        [], 'mark'),

    rule('mark-info', /^\[\*\] /,
        '[*]: a status line, saying what the tool is doing or saw, not whether it worked; look for [+] or [-] for that.',
        ['[*] <host>:<port> - Checking whether <alias> is real', '[*] <host>:<port> - Running <module>', '[*] Reading the credentials store...',
            '[*] Opening the desktop...',
            '[*] Scanned 1 of 1 hosts (100% complete)', '[*] Exploit completed, but no session was created.',
            '[*] Exploit failed: target does not have this vulnerability.'], 'mark'),
    rule('mark-good', /^\[\+\] /,
        '[+]: a success line, printed when a step works, so look for these first in a long answer.',
        ['[+] <host>:<port> - <alias> is real.'], 'mark'),
    rule('mark-bad', /^\[-\] /,
        '[-]: that did not work, and nothing is lost. Read the words after it, change what they name, such as the target or an option, then try again.',
        ['[-] No results from search', '[-] <host>:<port> - <alias> is not real. <reason>', '[-] <target> - <message>', '[-] Unknown target',
            '[-] <host>:<port> - Connection timed out', '[-] Target not verified. Run check first.', '[-] This finding gives nothing to use. Try another finding.',
            '[-] Exploit failed: wrong variant.', '[-] Exploit aborted: target is <product>.',
            '[-] Exploit aborted: version <version> not affected.', '[-] Exploit failed: <need>', '[-] Connection reset. Try again.'], 'mark'),

    // ---- a shell on the target (the prompt of a typed line, or what the shell printed)
    rule('prompt-user', /^[^\s@]+@[^\s:]+:\S*\$ ?$/,
        '$ at the end of the prompt: you are an ordinary user, not root, so some files and commands are closed to you.',
        ['<user>@<host>:<path>$'], 'prompt'),
    rule('prompt-root', /^[^\s@]+@[^\s:]+:\S*# ?$/,
        '# at the end of the prompt: you are root, the Linux account with full control of the machine.',
        ['<user>@<host>:<path>#'], 'prompt'),
    rule('background', /^Background session \d+\? \[y\/N\] ?$/,
        'Background: y leaves the session running and takes you back to msf, where sessions -i and its number returns to it; N stays here.',
        ['Background session <n>? [y/N]'], 'prompt'),
    rule('id', /^uid=\d+\([^)]*\) gid=\d+\([^)]*\) groups=\d/,
        "uid: the account's number (root is 0), gid its main group, and groups every group it is in, which decides what it may open."),
    rule('not-found', /^bash: [^:\s]+: command not found$/,
        'command not found: this shell has no program by that name, so check the spelling, as Linux commands are case-sensitive.',
        ['bash: <cmd>: command not found']),
    rule('denied', /^bash: (cd: )?.+: Permission denied$/,
        'Permission denied: your account lacks the rights for this; ls -l shows who owns a file and its rights, and id shows your account.',
        ['bash: cd: <path>: Permission denied', 'bash: <path>: Permission denied']),
    rule('no-such', /^bash: (cd: )?.+: No such file or directory$/,
        'No such file or directory: nothing exists at that path, and as Linux paths are case-sensitive, ls lists what is really there.',
        ['bash: cd: <path>: No such file or directory', 'bash: <path>: No such file or directory']),
    rule('win-denied', /^Access is denied\.$/,
        'Access is denied: Windows refused because your account lacks the rights to that file, folder or command.',
        ['Access is denied.']),

    // ---- a door controller's event log (session-machine.js), as cat prints it or grep does (file name, line number)
    // Weight 1: below the scan results, above lines with nothing to explain
    rule('door-card', /^(?:[\w./-]*events\.log:)?(?:\d+:)?\d{4}-\d\d-\d\d \d\d:\d\d:\d\d [\w-]+: door \d+ opened by card at reader \d+$/,
        "A card opened this door then, which can back up or break somebody's story; the line doesn't say whose card, and cards get lent.")
]);

/** The sentence for a line (its spans), or null. */
export function explain(line) {
    return ruleFor(line)?.text ?? null;
}

/** The weight of the line's rule, or null for a line with no sentence. */
export function explainWeight(line) {
    return ruleFor(line)?.weight ?? null;
}

function ruleFor(line) {
    if (!Array.isArray(line) || line.length === 0 || line.length > 64) return null;
    const spans = line.filter(s => s && typeof s === 'object');
    if (!spans.length) return null;
    const text = spans.map(s => (typeof s.text === 'string' ? s.text : '')).join('');
    if (text.length > MAX_TEXT) return null;
    // A typed line: only its prompt counts, never what the player typed after it
    const prompt = spans[0].cls === 'prompt' ? String(spans[0].text ?? '') : null;
    const subject = (prompt ?? text).trim();
    if (!subject) return null;
    for (const r of RULES) {
        if ((r.on === 'prompt') !== (prompt !== null)) continue;
        if (r.on === 'mark' && !MARK_CLASSES.includes(spans[0].cls)) continue;
        if (r.re.test(subject)) return r;
    }
    return null;
}
