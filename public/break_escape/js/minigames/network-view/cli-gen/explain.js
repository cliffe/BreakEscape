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
 * Each rule lists the TEMPLATES entries (scanner-output, scanner-errors, framework-console, session-shell)
 * whose printed line it explains; test/js/console-explain.test.mjs holds every other entry with a reason.
 * Pure: no DOM, storage, clock or random source.
 */

/** The longest a sentence may be. */
export const EXPLAIN_MAX = 160;

/** Lines longer than this are left unexplained (nothing the tools print comes near it). */
const MAX_TEXT = 600;

const rule = (id, re, text, templates = [], on = 'line') => Object.freeze({ id, re, text, templates: Object.freeze(templates), on });
const CODE = (code) => new RegExp(`^\\[-\\] Exploit aborted due to failure: ${code}: `);

export const RULES = Object.freeze([
    // ---- nmap
    rule('scan-report', /^Nmap scan report for \S/,
        'Scan report: the lines under this one, up to the next report, are all about this one machine.',
        ['Nmap scan report for ']),
    rule('host-up', /^Host is up \([\d.]+s latency\)\.$/,
        'Host is up: the machine replied. Latency is how long the reply took, in seconds; it says nothing about whether it can be attacked.',
        ['Host is up (', ' latency).']),
    rule('ignored', /^All \d+ scanned ports on .+ are in ignored states\.$/,
        'Ignored states: every port nmap tried was closed or filtered, so there is no port table for this machine.',
        [' scanned ports on ', ' are in ignored states.']),
    rule('not-shown', /^Not shown: \d+ closed (tcp|udp) ports \(reset\)$/,
        'Not shown: nmap hides closed ports to keep the table short. Reset means the machine refused each one straight away.',
        ['Not shown: ', ' closed tcp ports (reset)']),
    rule('head-version', /^PORT\s+STATE\s+SERVICE\s+VERSION$/,
        'VERSION column: with -sV, nmap talks to each open port and names the program and its version from what comes back.',
        ['PORT STATE SERVICE VERSION']),
    rule('head-plain', /^PORT\s+STATE\s+SERVICE$/,
        "SERVICE column: without -sV this is only nmap's guess from the port number. Add -sV to ask the program itself.",
        ['PORT STATE SERVICE']),
    rule('port-open', /^\d+\/(tcp|udp)\s+open(\s|$)/,
        "Open: a program on this port accepted nmap's probe, so something is listening there.",
        ['open']),
    rule('port-closed', /^\d+\/(tcp|udp)\s+closed(\s|$)/,
        'Closed: the machine answered, but no program is listening on this port.',
        ['closed']),
    rule('port-filtered', /^\d+\/(tcp|udp)\s+filtered(\s|$)/,
        "Filtered: something, often a firewall, stopped the probe, so nmap can't say whether the port is open.",
        ['filtered', '3389/tcp']),
    rule('mac', /^MAC Address: ([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2} \(Unknown\)$/,
        'MAC address: the network card\'s hardware address, seen only on your own local network. Unknown: nmap could not match it to a maker.',
        ['MAC Address: ', ' (Unknown)']),
    rule('service-info', /^Service Info: (Host: .+; )?OS: /,
        "Service Info: what the services' replies reveal about the machine, such as its name and system. CPE is a standard name for software.",
        ['Service Info: ', 'Host: ', '; ', 'OS: Windows; CPE: cpe:/o:microsoft:windows', 'OS: Linux; CPE: cpe:/o:linux:linux_kernel', 'OS: Unix']),
    rule('nmap-done', /^Nmap done: \d+ IP address(es)? \(\d+ hosts? up\) scanned( in [\d.]+ seconds)?$/,
        'Nmap done: how many addresses were scanned, how many of them replied, and how long the scan took.',
        ['Nmap done: 1 IP address (1 host up) scanned', 'Nmap done: ', ' IP addresses (', ' IP address (', ' hosts up) scanned', ' host up) scanned',
            ' in ', ' seconds', 'Nmap done: 1 IP address (0 hosts up) scanned', 'Nmap done: 0 IP addresses (0 hosts up) scanned']),
    rule('host-down', /^Note: Host seems down\. If it is really up, but blocking our ping probes, try -Pn$/,
        "Host seems down: nothing answered nmap's first check, a ping. The machine may be off, or set to ignore pings; -Pn skips that check.",
        ['Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn']),
    rule('vuln-head', /^\|\s+VULNERABLE:$/,
        'VULNERABLE: a vuln script reported a possible vulnerability on this service. State, below, says how sure it is.',
        ['VULNERABLE:']),
    rule('state-likely', /^\|\s+State: LIKELY VULNERABLE$/,
        'LIKELY VULNERABLE: the script matched something such as a version number but did not test it, so it may be a false positive.',
        ['LIKELY VULNERABLE', 'State: ']),
    rule('state-vulnerable', /^\|\s+State: VULNERABLE$/,
        'VULNERABLE: the vulnerability was tested and confirmed, not just guessed from a version number.',
        ['VULNERABLE']),
    rule('state-not', /^\|\s+State: NOT VULNERABLE$/,
        'NOT VULNERABLE: a test showed the vulnerability is not there. A scan that called it likely was a false positive.',
        ['NOT VULNERABLE']),
    rule('state-fixed', /^\|\s+State: NOT VULNERABLE \(fixed\)$/,
        'NOT VULNERABLE (fixed): the vulnerability was real, but the service has been patched since, so attacks on it fail.',
        ['NOT VULNERABLE (fixed)']),
    rule('risk', /^\|\s+Risk factor: (High|Medium|Low)$/,
        'Risk factor: how much harm the vulnerability could do if someone used it. It does not say how easy it is to use.',
        ['Risk factor: ']),
    rule('ids', /^\|\s+IDs:\s/,
        'IDs: reference numbers for this vulnerability. A CVE id is the public, shared name for a known vulnerability.',
        ['IDs:  ', '  CVE:', 'CVE:']),
    rule('handler', /^\[\*\] Started reverse TCP handler on \S+:\d+/,
        'Handler: your machine is now waiting on this address and port, so that the target can connect back to it.',
        ['[*] Started reverse TCP handler on <lhost>:4444 ']),
    rule('session-link', /^\[\*\] Command shell session \d+ opened \(\S+:\d+ -> \S+\)/,
        "Session opened: the first address:port is your end, the second is the target's end. sessions -i and its number opens it.",
        ['[*] Command shell session <n> opened', ' (<lhost>:4444 -> <target>)', ' at <time> +0000']),
    rule('session-closed', /^\[\*\] (\S+ - )?Command shell session \d+ closed\.\s+Reason: User exit$/,
        'Session closed: that connection to the target has ended. User exit means you ended it yourself, with exit.',
        ['[*] <address> - Command shell session <n> closed.  Reason: User exit', '[*] Command shell session <n> closed.  Reason: User exit']),
    rule('interaction', /^\[\*\] Starting interaction with \d+\.\.\.$/,
        'Starting interaction: what you type now runs on the target through the session, until you background it or exit.',
        ['[*] Starting interaction with <n>...']),
    rule('fail-bad-config', CODE('bad-config'),
        'bad-config: an option is wrong or missing, so the module stopped before trying. show options lists what it needs.',
        ['[-] Exploit aborted due to failure: <code>: <target> - <message>', 'bad-config']),
    rule('fail-unreachable', CODE('unreachable'),
        'unreachable: the module could not connect to that address and port at all.',
        ['unreachable']),
    rule('fail-not-vulnerable', CODE('not-vulnerable'),
        'not-vulnerable: the module found the target lacks the vulnerability it needs, so it stopped without attacking.',
        ['not-vulnerable']),
    rule('fail-no-access', CODE('no-access'),
        'no-access: the module reached the service but was refused, often because it needs a login or rights it lacks.',
        ['no-access']),
    rule('fail-no-target', CODE('no-target'),
        'no-target: the module does not support this target, such as a different product or version.',
        ['no-target']),
    rule('fail-disconnected', CODE('disconnected'),
        'disconnected: the connection dropped partway through. Running it again may work.',
        ['disconnected']),
    rule('fail-unknown', CODE('unknown'),
        'unknown: the module failed for a reason it could not name. The message after the dash is the best clue.',
        ['unknown']),
    rule('no-session', /^\[\*\] Exploit completed, but no session was created\.$/,
        'No session was created: the module ran to the end, but nothing connected back, so you have no shell.',
        ['[*] Exploit completed, but no session was created.']),
    rule('aux-done', /^\[\*\] Auxiliary module execution completed$/,
        'Auxiliary module: one that scans or tests but never opens a shell. This line means it finished, not that it found anything.',
        ['[*] Auxiliary module execution completed']),
    rule('check-vulnerable', /^\[\+\] (.+ - )?The target is vulnerable\.$/,
        'The target is vulnerable: check tested the service without attacking it and found the vulnerability it looks for.',
        ['[+] <target> - The target is vulnerable.']),
    rule('check-not', /^\[-\] (.+ - )?The target is not exploitable\./,
        'Not exploitable: check tested the service and did not find the vulnerability it looks for.',
        ['[-] <target> - The target is not exploitable. <reason>', '[-] The target is not exploitable. <reason>',
            '[-] The target is not exploitable. That vulnerability has been fixed.']),
    rule('rhosts', /^RHOSTS\s+(\S+\s+)?yes\s+The target host\(s\)/,
        "RHOSTS: the remote host or hosts the module works on. Required yes means it won't run until this has a value."),
    rule('options-head', /^Name\s+Current Setting\s+Required\s+Description$/,
        "Required: yes means the module won't run until that option has a value. Current Setting is what it holds now; set changes it.",
        ['Current Setting', 'Required']),
    rule('search-head', /^#\s+Name\s+Disclosure Date\s+Rank\s+Check\s+Description$/,
        'Rank: how reliable Metasploit rates each module, from Excellent down to Manual. Check yes means it can test a target first.',
        ['Disclosure Date', 'Rank', 'Check', 'Excellent', 'Great', 'Good', 'Normal', 'Average', 'Low', 'Manual']),
    rule('sessions-head', /^Id\s+Name\s+Type\s+Information\s+Connection$/,
        'Sessions: each row is a shell you hold. sessions -i and its Id opens it; Type says which system it runs on.',
        ['Id', 'Type', 'Information', 'Connection', 'shell linux', 'shell windows']),
    rule('mark-info', /^\[\*\] /,
        '[*]: an information line. Metasploit is saying what it is doing, not giving a result.',
        ['[*] <host>:<port> - Checking whether <alias> is real', '[*] <host>:<port> - Running <module>', '[*] Reading the credentials store...',
            '[*] Starting the Metasploit Framework console...', '[*] Opening the desktop...']),
    rule('mark-good', /^\[\+\] /,
        '[+]: a success line. The step it describes worked.',
        ['[+] <host>:<port> - <alias> is real.']),
    rule('mark-bad', /^\[-\] /,
        '[-]: an error line. The step it describes failed or could not run.',
        ['[-] No results from search', '[-] <host>:<port> - <alias> is not real. <reason>', '[-] <target> - <message>', '[-] Unknown target',
            '[-] <host>:<port> - Connection timed out', '[-] Target not verified. Run check first.', '[-] This finding gives nothing to use. Try another finding.',
            '[-] Exploit failed: target does not have this weakness.', '[-] Exploit failed: wrong variant.', '[-] Exploit aborted: target is <product>.',
            '[-] Exploit aborted: version <version> not affected.', '[-] Exploit failed: <need>', '[-] Connection reset. Try again.']),

    // ---- a shell on the target (the prompt of a typed line, or what the shell printed)
    rule('prompt-user', /^[^\s@]+@[^\s:]+:\S*\$ ?$/,
        '$ at the end of the prompt: you are an ordinary user, not root, so some files and commands are closed to you.',
        ['<user>@<host>:<path>$'], 'prompt'),
    rule('prompt-root', /^[^\s@]+@[^\s:]+:\S*# ?$/,
        '# at the end of the prompt: you are root, the Linux account with full control of the machine.',
        ['<user>@<host>:<path>#'], 'prompt'),
    rule('background', /^Background session \d+\? \[y\/N\] ?$/,
        'Background: y keeps the session open and returns you to msf, where sessions -i and its number goes back. N stays here.',
        ['Background session <n>? [y/N]'], 'prompt'),
    rule('id', /^uid=\d+\([^)]*\) gid=\d+\([^)]*\) groups=\d/,
        'uid: the account\'s number, and root is 0. gid is its main group; groups lists every group it is in, which decides what it may open.'),
    rule('not-found', /^bash: [^:\s]+: command not found$/,
        'command not found: this shell has no program by that name. Check the spelling; Linux commands are case-sensitive.',
        ['bash: <cmd>: command not found']),
    rule('denied', /^bash: (cd: )?.+: Permission denied$/,
        'Permission denied: your account lacks the rights for this. Every file belongs to a user and a group; ls -l shows them, id shows yours.',
        ['bash: cd: <path>: Permission denied', 'bash: <path>: Permission denied']),
    rule('no-such', /^bash: (cd: )?.+: No such file or directory$/,
        'No such file or directory: nothing exists at that path. Linux paths are case-sensitive; ls lists what is there.',
        ['bash: cd: <path>: No such file or directory', 'bash: <path>: No such file or directory']),
    rule('win-denied', /^Access is denied\.$/,
        'Access is denied: Windows refused because your account lacks the rights to that file, folder or command.',
        ['Access is denied.']),
    rule('win-unknown', /^'.+' is not recognized as an internal or external command,$/,
        'Not recognized: Windows has no command or program by that name here. Check the spelling.',
        ["'<cmd>' is not recognized as an internal or external command,"])
]);

/** The sentence for a line (its spans), or null. */
export function explain(line) {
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
        if (r.re.test(subject)) return r.text;
    }
    return null;
}
