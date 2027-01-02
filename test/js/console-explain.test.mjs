// "Explain this line": one constant sentence per kind of console line (cli-gen/explain.js) and the
// log's tap-to-open note (terminal-log-lines.js).
// Run with: node test/js/console-explain.test.mjs
// EXPLAIN_TREE=<folder holding public/ and a package.json> reads the generators' TEMPLATES from that tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { imp } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const tree = process.env.EXPLAIN_TREE ? resolve(process.env.EXPLAIN_TREE) : repo;
const GEN = 'public/break_escape/js/minigames/network-view/cli-gen';
const { RULES, EXPLAIN_MAX, explain, explainWeight } = await import(pathToFileURL(join(repo, GEN, 'explain.js')));
const { createLineView, EXPLAINABLE_CLASS, EXPLAIN_LAST_CLASS, NOTE_CLASS } = await imp('minigames/network-view/terminal-log-lines.js');
const GENERATORS = ['scanner-output', 'scanner-errors', 'framework-console', 'session-shell'];
const TEMPLATES = {};
for (const name of GENERATORS) TEMPLATES[name] = (await import(pathToFileURL(join(tree, GEN, `${name}.js`)))).TEMPLATES;

// ---------------------------------------------------------------------------------------------
// Templates left without a sentence, by reason
//   fragment: part of a line (a whole line is what gets explained)    note: this console's own plain English
//   heading: a title or column heading     ambiguous: could be read two ways     file: a machine's file content
//   help: help text     banner: the start-up picture     plain: the line says what it means, or a wider rule takes it
// ---------------------------------------------------------------------------------------------
const lines = (s) => s.split('\n').filter(l => l !== '').map(l => JSON.parse(l));
const SKIP = {
    fragment: lines(String.raw`
" at "
"unknown host"
"All "
" answers, but not on a numbered port."
": "
" hosts up"
" host up"
"| "
"|   "
"|     "
"|       "
"|         "
"|_  "
"|_    "
"|_      "
"|_        "
"finding "
"https://advisories.example/"
"tcpmux"
"echo"
"ftp"
"ssh"
"telnet"
"smtp"
"domain"
"http"
"pop3"
"rpcbind"
"msrpc"
"netbios-ssn"
"imap"
"snmp"
"ldap"
"https"
"microsoft-ds"
"printer"
"rtsp"
"submission"
"ipp"
"imaps"
"ms-sql-s"
"nfs"
"mysql"
"ms-wbt-server"
"sip"
"postgresql"
"vnc"
"jetdirect"
"http-proxy"
"nmap: unrecognized option '"
"'"
"nmap: option '"
"' requires an argument"
"Found no matches for the service mask '"
"' and your specified protocols"
"Failed to resolve \""
"\"."
"nmap: option requires an argument -- '"
"Your port range "
" is backwards. Did you mean "
"?"
"false"
"0"
"Name:"
"Module:"
"License:"
"Rank:"
"Disclosed:"
"Check supported:"
"<n> more modules match. Type search <word> or search all to list them."
"<who> @ <host>"
"Yes"
"account: <who>"
"********"
"<class> on <service>"
"<host>:<port>"
"<host>:<port> (<name>)"
"Defence:"
"Module: "
"Name: "
"Rank: "
"Disclosed: "
"Check: "
"Description: "
"Target: "
"Port: "
"Finding: "
"Status: "
"Risk: "
"Because: "
"<description> (<alias>)"
"<host id> (<address>)"
"the attack"
"<f> is real."
"Linux"
"6.1.0-12-brackmoor"
"GNU/Linux"
"x86_64"
`),
    note: lines(String.raw`
"Nothing is listening on this machine, so there is nothing to attack on it directly."
"<n> listed machine didn't answer the ping. Type hosts in msfconsole to see every listed machine."
"<n> listed machines didn't answer the ping. Type hosts in msfconsole to see every listed machine."
"Type help to see the commands this terminal takes."
"End the command with a machine, as in nmap -sV <machine>."
"Machines listed here:"
"No machines are listed yet. Sweep a network first."
"Put a value after that option."
"Put a value after that option, such as -p 80."
"Put a value after that option, such as --script vuln."
"Put a value after that option, such as -oN scan.txt."
"Put a value after that option, such as -oX scan.xml."
"Put a value after that option, such as -oG scan.txt."
"Put a value after that option, such as -oA scan."
"Put a value after that option, such as --top-ports 100."
"Put a value after that option, such as --min-rate 100."
"Put a value after that option, such as --max-retries 2."
"Put a value after that option, such as -e eth0."
"This terminal takes port numbers, such as -p 80 or -p 80,443."
"Give ports as numbers, such as -p 80 or -p 80,443."
"Find out why it is switched off, then scan it again."
"Select a module first: use <module>"
"none set: set RHOSTS <address>"
"none set: set SESSION <number>"
"Type search on its own to list them all."
"Your attacks are listed here once a check finds a vulnerability they match: db_nmap -sV --script vuln -p <port> <host>"
"You have no attacks yet. Techniques you learn in the mission are listed here."
"Select a module first: search, then use <number>."
"Finding (this console only):"
"1 more module matches. Type search <word> or search all to list it."
"Session <n> on <host> is not responding. It is kept, and answers again under the same number once <host> is back."
"In this console, check tests the finding itself. It doesn't tell you whether this attack fits it."
"No hosts found yet. Sweep the network first: db_nmap -sn <range>"
"No hosts found yet. A network link is not responding, so the hosts behind it cannot be listed."
"no screen"
"This link is not responding: <host> is off."
"Nothing matched, so RHOSTS is unchanged."
"A module here takes one target, so RHOSTS is unchanged. Matched: <list>"
"The link to <host> is not responding, so RHOSTS is unchanged."
"Left out, not reachable right now: <list>"
"RHOSTS is unchanged."
"No services found yet. Scan a host first: db_nmap -sV <host>"
"Rows for machines that cannot be reached now are from an earlier scan."
"No vulnerabilities found yet. Check a service first: db_nmap -sV --script vuln -p <port> <host>"
"No passwords held yet. Capture or find one, then type creds again."
"Could not load your passwords. Type creds to try again."
"You hold 1 captured password hash that is not cracked yet. Your capture log opens the cracker."
"You hold <n> captured password hashes that are not cracked yet. Your capture log opens the cracker."
"Crack a captured hash at the $ prompt: ls ~/loot, then john."
"Type open <host> to use it."
"Type sessions -i <n> to use it."
"(prompt added by this console; a raw shell may show none)"
"Type y or n."
"<cmd> isn't part of this console. Type help for what is."
"You are in session <n>'s shell. background (Ctrl+Z) returns to msf."
"This is a Windows command shell: type help for its commands."
"This is a Linux shell: type help for its commands."
"The desktop is separate: type desktop to open it."
"(Desktop here holds the files on this PC's desktop; type desktop for the desktop view)"
"(this console opens at most <n> desktop folders for one line: the rest show as empty)"
"The password hashes in /etc/shadow aren't part of this console."
"Game command: opens the session's desktop view."
"(<cmd> only reads, but this console leaves it out)"
"(line too long: only its first <n> characters were read)"
"(line too long: nothing was run; this console reads <n> characters)"
"(every entry is listed: this console doesn't filter by attribute)"
`),
    heading: lines(String.raw`
"NOT VULNERABLE:"
"Extra information:"
"References:"
"Global Options:"
"Option"
"Description"
"Matching Modules"
"Module options (<module>):"
"Basic options:"
"Description:"
"Jobs"
"Active sessions"
"address"
"name"
"purpose"
"info"
"comments"
"host"
"port"
"proto"
"status"
"user"
"private"
"origin"
"where"
"Hosts"
"Services"
"Vulnerabilities"
"Credentials"
"#"
"Name"
`),
    ambiguous: lines(String.raw`
"Possible vulnerability"
"<path>>"
"<n>  <line>"
`),
    file: lines(String.raw`
"PRETTY_NAME=\"Brackmoor Linux <version>\""
`),
    help: lines(String.raw`
"find PATH -perm -u=s"
"list files with the setuid bit"
"find PATH -writable"
"list files you can write to"
"icacls PATH"
"show who can change a file or folder"
"sc qc NAME"
"show how a service is set up"
"records"
"open the staff records on this desk (admin)"
"ConsoleLogging"
"Log all console input and output"
"LogLevel"
"Verbosity of logs (default 0, max 3)"
"SessionLogging"
"Log all input and output for sessions"
"TimestampOutput"
"Prefix all console output with a timestamp"
"VERBOSE"
"Enable detailed status messages - the specific behavior can differ per module"
"Interact with a module by name or index. For example info <n>, use <n> or use <path>"
"View the full module info with the info, or info -d command."
"View the full module info with the info -d command."
"Commands in this shell:"
"<cmd>: <description>"
"whoami"
"print the account you are signed in as"
"id"
"print the account, its group and its groups"
"hostname"
"print this machine's name"
"uname -a"
"print the system name and kernel"
"ip a"
"print this machine's network addresses"
"route -n, ip route"
"print this machine's routes"
"ifconfig [<card>]"
"print this machine's network cards"
"arp [-a] [-n]"
"print the nearby machines this one has talked to"
"pwd"
"print the folder you are in"
"cd <folder>"
"change folder (.., ~ and / work)"
"ls [-l] [-a]"
"list a folder"
"cat <file>"
"print a file"
"head, tail, tac, nl"
"print the start or end of a file, backwards or numbered"
"grep <text>"
"print the lines that match"
"find <folder>"
"list files by name or type"
"wc, sort, uniq, cut"
"count, sort and cut lines"
"ps, ss, netstat"
"list processes and network sockets"
"df, free, uptime"
"print disks, memory and time since boot"
"w, who, last"
"print who is signed in, and recent sign-ins"
"env, history"
"print the variables, or the commands typed"
"man <command>"
"print a command's manual page"
"echo <text>"
"print the text"
"clear"
"clear the screen"
"desktop"
"game command: open this machine's desktop"
"background"
"put this session in the background"
"exit"
"close this session"
"ver"
"print the Windows version"
"systeminfo"
"print this machine's details"
"ipconfig [/all]"
"route print"
"arp -a"
"print or change the folder (.. and \\ work)"
"dir [/b]"
"tree [/f]"
"draw the folders"
"type <file>"
"find, findstr"
"tasklist, netstat"
"list processes and network connections"
"set, net user"
"print the variables, or your account"
"cls"
`),
    banner: lines(String.raw`
"          .-------------------------."
"          |  >_                     |"
"          |     knock, knock...     |"
"          |                         |"
"          '------------.------------'"
"                  _____|_____"
"                     _|_"
"                    |[_]|          .  -  ~"
"                    /___\\    .  -  ~"
"                    |   |"
"                    | # |"
"              ~~~~~~|___|~~~~~~~~~~~~~~~~~~"
"                 /\\           /\\"
"                /  \\_________/  \\"
"                |   o       o   |"
"                 \\      ^      /"
"                  '.   ---   .'"
"                    '-------'"
"        [ ]---[ ]---[ ]         [ ]"
"               |     |           |"
"              [ ]   [ ]---[ ]---[*]"
"               |                 |"
"        [ ]---[ ]               [ ]"
"metasploit v6.4.0-dev"
"       =[ "
"+ -- --=[ "
" - "
"]"
"<n> exploits"
"<n> auxiliary"
"<n> payloads"
"<n> post"
"<n> encoders"
"<n> nops"
"<n> evasion"
"Metasploit tip: Type search on its own to list every module you can use"
"Metasploit tip: Use show options to see what a module needs before you run it"
"Metasploit tip: Use check to test a finding before you use run on it"
"Metasploit tip: Use sessions -i <n> to interact with a session you hold"
"Metasploit tip: Use hosts and services to list what your scans have found"
`),
    plain: lines(String.raw`
"Nmap scan report for "
"Nmap done: 1 IP address (1 host up) scanned"
"Nmap done: "
" IP addresses ("
" IP address ("
" hosts up) scanned"
" host up) scanned"
" in "
" seconds"
"Nmap done: 1 IP address (0 hosts up) scanned"
"Nmap done: 0 IP addresses (0 hosts up) scanned"
"'<cmd>' is not recognized as an internal or external command,"
"Starting Nmap 7.95 ( https://nmap.org )"
"Service detection performed. Please report any incorrect results at https://nmap.org/submit/ ."
"Disclosure date: "
"See the output of nmap -h for a summary of options."
"WARNING: No targets were specified, so 0 hosts scanned."
"Error #487: Your port specifications are illegal.  Example of proper form: \"-100,200-1024,T:3000-4000,U:60000-\""
"Ports specified must be between 0 and 65535 inclusive"
"QUITTING!"
"Metasploit Framework License (BSD)"
"No active jobs."
"Framework: 6.4.0-dev"
"Console  : 6.4.0-dev"
"No active sessions."
"[*] Starting the Metasploit Framework console..."
"<f> is not real."
"No such target."
"The connection timed out."
"<f> has not been checked. Run check first."
"<f> is not exploitable. <reason>"
"<f> gives nothing to use."
"Already worked here."
"<f> on <p> has been fixed."
"<f> on <p> is not the kind of vulnerability this module targets."
"<f> on <p> is a different variant from the one this module targets."
"This module is for a different product. The target is <p>."
"<p> is not affected."
"The connection was reset. Run it again."
"msf >"
"msf <type>(<module>) >"
"$"
"bash: cd: <path>: Not a directory"
"bash: cd: too many arguments"
"bash: <path>: Is a directory"
"uname: invalid option -- '<x>'"
"Try '<cmd> --help' for more information."
"bash: history: <x>: numeric argument required"
"bash: cd: OLDPWD not set"
"uname: extra operand '<x>'"
"uname: unrecognized option '<x>'"
"bash: help: no help topics match '<word>'."
"operable program or batch file."
"The system cannot find the path specified."
"The system cannot find the file specified."
"The system cannot find the drive specified."
"The directory name is invalid."
"ECHO is on."
" Directory of <path>"
"     Total Files Listed:"
"File Not Found"
"This command is not supported by the help utility."
"Linux <host> <release> <version> x86_64 GNU/Linux"
"The syntax of the command is incorrect."
`),
};
const SKIPPED = new Set(Object.values(SKIP).flat());
const IN_RULES = new Set(RULES.flatMap(r => r.templates));

test('every template of the four generators has a sentence or a reason for none', () => {
    const missing = [];
    for (const [name, list] of Object.entries(TEMPLATES)) {
        assert.ok(Array.isArray(list) && list.length > 0, `${name} has TEMPLATES`);
        for (const t of list) if (!IN_RULES.has(t) && !SKIPPED.has(t)) missing.push(`${name}: ${JSON.stringify(t)}`);
    }
    assert.equal(missing.length, 0, `${missing.length} line(s) of console output have no explanation and no reason for none:\n  ${missing.join('\n  ')}\n`
        + 'For each, add it to a rule\'s templates in cli-gen/explain.js or to a skip list in test/js/console-explain.test.mjs.');
});

test('the rule lists and skip lists hold no stale or doubled entry', () => {
    const all = new Set(Object.values(TEMPLATES).flat());
    assert.deepEqual([...IN_RULES].filter(t => !all.has(t)), [], 'rule templates the generators no longer have');
    assert.deepEqual([...SKIPPED].filter(t => IN_RULES.has(t)), [], 'in a rule and in a skip list');
    // Another tree may have dropped a line main still prints
    if (tree === repo) assert.deepEqual([...SKIPPED].filter(t => !all.has(t)), [], 'skip entries the generators no longer have');
});

test('every sentence is one constant string: short, its own, no "weakness", no em dash', () => {
    const source = readFileSync(join(repo, GEN, 'explain.js'), 'utf8');
    for (const r of RULES) {
        assert.equal(typeof r.text, 'string', r.id);
        assert.ok(r.text.length > 20 && r.text.length <= EXPLAIN_MAX && EXPLAIN_MAX === 160, `${r.id}: ${r.text.length} characters`);
        assert.doesNotMatch(r.text, /weakness|simulat|\u2014|\u2013|\n|\$\{|<[a-z]+>/i, r.id);
        // Written out whole in the file, as a literal
        assert.ok([r.text, r.text.replaceAll("'", "\\'")].some(t => source.includes(`'${t}'`) || source.includes(`"${t}"`)), `${r.id} is not a literal`);
    }
    assert.equal(new Set(RULES.map(r => r.text)).size, RULES.length);
    assert.equal(new Set(RULES.map(r => r.id)).size, RULES.length);
});

// ---------------------------------------------------------------------------------------------
// Whole lines
// ---------------------------------------------------------------------------------------------
const ruleOf = (spans) => { const t = explain(spans); return t === null ? null : RULES.find(r => r.text === t).id; };
const plain = (text) => [{ text }];
const typed = (prompt, rest = '') => [{ text: `${prompt} `, cls: 'prompt' }, { text: rest }];
const tool = (mark, rest) => [{ text: mark, cls: 'note' }, { text: rest }];

/** The golden form, `[cls@w|text]` with bare text between; a span's text may hold brackets of its own. */
function parseGolden(line) {
    const spans = [];
    const open = /\[([a-z -]*)(?:@\d+)?\|/y;
    let bare = '';
    const flush = () => { if (bare) spans.push({ text: bare }); bare = ''; };
    for (let i = 0; i < line.length;) {
        open.lastIndex = i;
        const m = open.exec(line);
        if (!m) { bare += line[i++]; continue; }
        flush();
        let depth = 1;
        let j = open.lastIndex;
        for (; j < line.length; j++) {
            if (line[j] === '[') depth++;
            else if (line[j] === ']' && --depth === 0) break;
        }
        spans.push({ text: line.slice(open.lastIndex, j), ...(m[1] ? { cls: m[1] } : {}) });
        i = j + 1;
    }
    flush();
    return spans;
}

const GOLD = join(here, 'fixtures/network-view/cli-golden');
const golden = ['scanner', 'framework'].flatMap(kind => readdirSync(join(GOLD, kind)).filter(f => f.endsWith('.txt'))
    .flatMap(f => readFileSync(join(GOLD, kind, f), 'utf8').split('\n').map(parseGolden))).filter(s => s.length);

/** Rules the recorded output holds a line for; the rest have only the lines built below. */
const IN_GOLDEN = ['host-up', 'head-version', 'port-open', 'mac', 'host-down', 'vuln-head', 'state-likely',
    'state-vulnerable', 'state-not', 'state-fixed', 'risk', 'ids', 'session-link', 'aux-done', 'check-not', 'rhosts', 'options-head',
    'search-head', 'sessions-head', 'mark-info', 'mark-good', 'mark-bad'];

test('the recorded output: each line gets the rule for its own wording', () => {
    const hit = new Set(golden.map(ruleOf).filter(Boolean));
    assert.deepEqual(IN_GOLDEN.filter(id => !hit.has(id)), []);
    const expect = [[/^Host is up \(/, 'host-up'], [/^\d+\/tcp\s+open\b/, 'port-open'],
        [/^\d+\/tcp\s+filtered\b/, 'port-filtered'], [/^MAC Address: /, 'mac'],
        [/^\|\s+State: LIKELY/, 'state-likely'], [/^\[\*\] Command shell session \d+ opened \(/, 'session-link']];
    for (const spans of golden) {
        const text = spans.map(s => s.text).join('').trim();
        for (const [re, id] of expect) if (re.test(text)) assert.equal(ruleOf(spans), id, text);
    }
});

// Two sets of the parts of a line that change from game to game
const A = { host: 'zebrafinch-01', addr: '10.61.72.83', other: '10.61.72.94', name: 'Quillwort Panel 9.7', n: '37', m: '58', port: '8317', user: 'mabel_k', cve: 'CVE-2027-904117', cmd: 'frobnicate', path: '/srv/otter', mac: '02:DA:67:CE:97:40', lat: '0.00731' };
const B = { host: 'walrus-desk', addr: '192.168.44.219', other: '172.29.13.61', name: 'Bramblecote Share 3.2', n: '64', m: '91', port: '5902', user: 'tobiah_r', cve: 'TRN-2027-551208', cmd: 'zyxwv', path: 'C:\\Herons\\ledger.txt', mac: '02:5B:52:9F:AF:89', lat: '0.48206' };

/** One whole line per rule (or more), built from its parts. */
const SAMPLES = {
    'host-up': v => [plain(`Host is up (${v.lat}s latency).`)],
    ignored: v => [plain(`All ${v.port} scanned ports on ${v.host} (${v.addr}) are in ignored states.`)],
    'not-shown': v => [plain(`Not shown: ${v.port} closed tcp ports (reset)`)],
    'head-version': () => [plain('PORT     STATE SERVICE VERSION')],
    'head-plain': () => [plain('PORT     STATE SERVICE')],
    'port-open': v => [plain(`${v.port}/tcp open  http    ${v.name}`)],
    'port-closed': v => [plain(`${v.port}/tcp closed http`)],
    'port-filtered': v => [plain(`${v.port}/tcp filtered ms-wbt-server`)],
    mac: v => [plain(`MAC Address: ${v.mac} (Unknown)`)],
    'service-info': v => [plain(`Service Info: Host: ${v.host}; OS: Linux; CPE: cpe:/o:linux:linux_kernel`), plain('Service Info: OS: Unix')],
    'host-down': () => [plain('Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn')],
    'vuln-head': () => [plain('|   VULNERABLE:')],
    'state-likely': () => [plain('|     State: LIKELY VULNERABLE')],
    'state-vulnerable': () => [plain('|     State: VULNERABLE')],
    'state-not': () => [plain('|     State: NOT VULNERABLE')],
    'state-fixed': () => [plain('|     State: NOT VULNERABLE (fixed)')],
    risk: () => [plain('|     Risk factor: High')],
    ids: v => [plain(`|     IDs:  CVE:${v.cve}`)],
    handler: v => [tool('[*]', ` Started reverse TCP handler on ${v.addr}:4444 `)],
    'session-link': v => [tool('[*]', ` Command shell session ${v.n} opened (${v.addr}:4444 -> ${v.other}:${v.port}) at 2027-01-01 10:12:13 +0000`)],
    'session-closed': v => [tool('[*]', ` ${v.addr} - Command shell session ${v.n} closed.  Reason: User exit`), tool('[*]', ` Command shell session ${v.n} closed.  Reason: User exit`)],
    interaction: v => [tool('[*]', ` Starting interaction with ${v.n}...`)],
    ...Object.fromEntries(['bad-config', 'unreachable', 'not-vulnerable', 'no-access', 'no-target', 'disconnected', 'unknown'].map(code =>
        [`fail-${code}`, v => [tool('[-]', ` Exploit aborted due to failure: ${code}: ${v.addr}:${v.port} - ${v.name} is not affected.`)]])),
    'aux-done': () => [tool('[*]', ' Auxiliary module execution completed')],
    'check-vulnerable': v => [tool('[+]', ` ${v.addr}:${v.port} - The target is vulnerable.`)],
    'check-not': v => [tool('[-]', ` ${v.addr}:${v.port} - The target is not exploitable. ${v.name} has been patched.`), tool('[*]', ' The target is not exploitable. That vulnerability has been fixed.')],
    rhosts: v => [plain(`  RHOSTS  ${v.addr}       yes       The target host(s), see the module guide`), plain('  RHOSTS                    yes       The target host(s), see the module guide')],
    'options-head': () => [plain('  Name    Current Setting  Required  Description')],
    'search-head': () => [plain('   #  Name             Disclosure Date  Rank    Check  Description')],
    'sessions-head': () => [plain('   Id  Name  Type           Information                   Connection')],
    'step-run': v => [tool('[*]', ` Running against session ${v.n} (${v.user} @ ${v.host})`)],
    'step-admin': v => [[{ text: '[+]', cls: 'ok' }, { text: ` Session ${v.n} is now an admin session (root @ ${v.host})` }]],
    'step-already': v => [tool('[*]', ` Session ${v.n} is already an admin session (root @ ${v.host})`)],
    'mark-info': v => [tool('[*]', ` ${v.addr}:${v.port} - Running ${v.name}`)],
    'mark-good': v => [tool('[+]', ` ${v.addr}:${v.port} - f1 is real.`)],
    'mark-bad': v => [tool('[-]', ` ${v.addr}:${v.port} - Connection timed out`), tool('[-]', ' Exploit failed: wrong variant.')],
    'prompt-user': v => [typed(`${v.user}@${v.host}:~$`, `cat ${v.name}`), typed(`${v.user}@${v.host}:/srv/otter$`)],
    'prompt-root': v => [typed(`root@${v.host}:~#`, `cat ${v.name}`)],
    background: v => [typed(`Background session ${v.n}? [y/N]`, 'y')],
    id: v => [plain(`uid=${v.port}(${v.user}) gid=${v.port}(${v.user}) groups=${v.port}(${v.user}),27(sudo)`)],
    'not-found': v => [plain(`bash: ${v.cmd}: command not found`)],
    denied: v => [plain(`bash: ${v.path}: Permission denied`), plain(`bash: cd: ${v.path}: Permission denied`)],
    'no-such': v => [plain(`bash: ${v.path}: No such file or directory`), plain(`bash: cd: ${v.path}: No such file or directory`)],
    'win-denied': () => [plain('Access is denied.')],
    'door-card': v => [plain(`2026-12-30 08:07:42 ${v.host}: door ${v.n} opened by card at reader ${v.n}`)],
    'john-salted': () => [plain('Loaded 1 password hash (sha512crypt, crypt(3) $6$ [SHA512 256/256 AVX2 4x])')],
    'john-nt': () => [plain('Loaded 1 password hash (NT [MD4 256/256 AVX2 8x3])')],
    'john-nomatch': () => [[{ text: 'No match', cls: 'note' }]]
};
// Parts that must never turn up in a sentence ("root" and fixed words are not variable)
const PARTS = ['host', 'addr', 'other', 'name', 'n', 'm', 'port', 'user', 'cve', 'cmd', 'path', 'mac', 'lat'];

test('every rule has a whole line of its own, and the sentence is the same whatever the host, name or port', () => {
    assert.deepEqual(Object.keys(SAMPLES).sort(), RULES.map(r => r.id).sort());
    for (const r of RULES) {
        const a = SAMPLES[r.id](A), b = SAMPLES[r.id](B);
        for (const [i, spans] of a.entries()) {
            const shown = spans.map(s => s.text).join('');
            assert.equal(ruleOf(spans), r.id, shown);
            assert.equal(explain(b[i]), explain(spans), shown);
        }
        for (const v of [A, B]) {
            const used = JSON.stringify(SAMPLES[r.id](v));
            // Short numbers are matched as whole words, so "37" is not found inside another number
            for (const k of PARTS) {
                if (!used.includes(JSON.stringify(v[k]).slice(1, -1))) continue;
                const word = v[k].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                assert.doesNotMatch(r.text, new RegExp(`(?<![\\w.])${word}(?![\\w])`, 'i'), `${r.id} repeats its line's ${k}`);
            }
        }
    }
});

test('a typed line is matched on its prompt only', () => {
    for (const rest of ['[*] Starting interaction with 1...', 'Access is denied.', 'Nmap scan report for x', 'uid=0(root) gid=0(root) groups=0(root)']) {
        assert.equal(explain(typed('msf >', rest)), null, rest);
        assert.equal(explain(typed('$', rest)), null, rest);
        assert.equal(ruleOf(typed('mabel@hut:~$', rest)), 'prompt-user', rest);
    }
    // A printed line is not read as a prompt
    assert.equal(explain(plain('mabel@hut:~$')), null);
});

test('john: the Loaded lines and the no-match note as the console prints them', async () => {
    const C = await imp('minigames/network-view/cli-gen/cracker-console.js');
    const row = (id, salted, username) => ({ id, kind: 'hash', token: 'AAAA', salted, status: 'ready', account: { username } });
    const s = C.createState({ rows: [row('h1', false, 'a'), row('h2', true, 'b')] });
    const said = (lines) => lines.map(ruleOf).filter(Boolean);
    const fast = C.command(s, ['john', 'a.hash']);
    assert.deepEqual(said(fast.lines), ['john-nt']);
    assert.deepEqual(said(C.command(s, ['john', 'b.hash']).lines), ['john-salted']);
    const end = C.answer(fast.state, 'h1', fast.post.seq, { success: true, status: 'nomatch' });
    assert.deepEqual(said(end.lines), ['john-nomatch']);
    assert.equal(explain(plain('No match')), null, 'only as a note');
    for (const id of ['john-salted', 'john-nt', 'john-nomatch']) assert.equal(RULES.find(r => r.id === id).weight, 2, id);
});

test('lines with no fixed wording get nothing', () => {
    for (const t of ['', '   ', 'hello', 'Host is up', 'Host is up (soon latency).', '80/tcp opened', '[*]no space', 'Access is denied. Really.',
        'x'.repeat(5000), `Nmap scan report for ${'x'.repeat(5000)}`]) assert.equal(explain(plain(t)), null, t.slice(0, 60));
    for (const line of [null, undefined, 'Access is denied.', {}, [], [null], [{}], [{ text: 5 }], Array(65).fill({ text: 'a' })]) {
        assert.equal(explain(line), null);
    }
});

// ---------------------------------------------------------------------------------------------
// The drawer
// ---------------------------------------------------------------------------------------------
const UP = () => plain('Host is up (0.00017s latency).');
const OPEN = () => plain('80/tcp open  http');
const NONE = () => plain('nothing to say about this');

function setup(lines, options) {
    window.getSelection().removeAllRanges();
    document.body.innerHTML = '';
    const box = document.createElement('div');
    box.setAttribute('role', 'log');
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
    const view = createLineView(box, options);
    view.draw(lines);
    const rows = () => [...box.querySelectorAll('.network-term-line-out')];
    const notes = () => [...box.querySelectorAll(`.${NOTE_CLASS}`)];
    const mouse = (el, type, at = {}) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...at }));
    const tap = (el) => { mouse(el, 'pointerdown'); mouse(el, 'click'); };
    const key = (k, more = {}) => {
        const e = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more });
        (box.contains(document.activeElement) ? document.activeElement : box).dispatchEvent(e);
        return e;
    };
    return { box, view, rows, notes, mouse, tap, key };
}
const sentence = (line) => explain(line);

test('drawer: a tap opens the note under its line, a second tap closes it, one at a time', () => {
    const s = setup([UP(), NONE(), OPEN()]);
    const [up, none, port] = s.rows();
    assert.deepEqual(s.rows().map(r => r.classList.contains(EXPLAINABLE_CLASS)), [true, false, true]);
    assert.deepEqual(s.rows().map(r => r.classList.contains(EXPLAIN_LAST_CLASS)), [false, false, true]);
    s.tap(up.querySelector('span'));
    assert.equal(s.notes().length, 1);
    assert.equal(up.nextElementSibling, s.notes()[0]);
    assert.equal(s.view.openNote(), sentence(UP()));
    s.tap(up);
    assert.equal(s.notes().length, 0);
    s.tap(up);
    s.tap(port);
    assert.deepEqual(s.notes().map(n => n.textContent), [sentence(OPEN())]);
    assert.equal(port.nextElementSibling, s.notes()[0]);
    // A line with no note closes the open one; so does a tap on the note
    s.tap(none);
    assert.equal(s.notes().length, 0);
    s.tap(port);
    s.tap(s.notes()[0]);
    assert.equal(s.notes().length, 0);
    assert.equal(none.textContent, 'nothing to say about this');
    s.view.destroy();
});

test('drawer: selecting, dragging and controls in a line do not open a note', () => {
    const s = setup([UP(), OPEN()], {
        decorate: (part, span) => {
            if (!span.text.startsWith('80/')) return false;
            part.innerHTML = '<span class="word">80/tcp open </span><button type="button">show</button>';
            return true;
        }
    });
    const [up, port] = s.rows();
    const range = document.createRange();
    range.selectNodeContents(up);
    window.getSelection().addRange(range);
    s.tap(up);
    assert.equal(s.notes().length, 0, 'text selected');
    window.getSelection().removeAllRanges();
    s.mouse(up, 'pointerdown', { clientX: 10, clientY: 10 });
    s.mouse(up, 'click', { clientX: 60, clientY: 10 });
    assert.equal(s.notes().length, 0, 'dragged');
    s.mouse(up, 'pointerdown');
    s.box.scrollTop = 40;
    s.mouse(up, 'click');
    assert.equal(s.notes().length, 0, 'the log scrolled under the finger');
    s.tap(port.querySelector('button'));
    assert.equal(s.notes().length, 0, 'button');
    s.tap(port.querySelector('.word'));
    assert.equal(s.notes().length, 1, 'the words beside the button');
    s.view.destroy();
});

test('drawer: the note goes with its line, on reset and on destroy; none of it is in the lines', () => {
    const lines = [UP(), OPEN()];
    const before = JSON.stringify(lines);
    const s = setup(lines);
    s.tap(s.rows()[0]);
    assert.equal(JSON.stringify(lines), before);
    assert.equal(s.view.drawn().length, 2);
    // A new line leaves the open note where it is, and takes the "?" mark
    lines.push(plain('Access is denied.'));
    s.view.draw(lines);
    assert.equal(s.notes().length, 1);
    assert.deepEqual(s.rows().map(r => r.classList.contains(EXPLAIN_LAST_CLASS)), [false, false, true]);
    lines.shift();
    s.view.draw(lines);
    assert.equal(s.notes().length, 0, 'its line was dropped');
    assert.equal(s.view.openNote(), null);
    s.tap(s.rows()[0]);
    s.view.reset();
    assert.equal(s.box.children.length, 0);
    assert.equal(s.view.openNote(), null);
    // A screen redrawn after an empty log
    s.view.draw(lines);
    assert.equal(s.notes().length, 0);
    s.tap(s.rows()[0]);
    s.view.destroy();
    assert.equal(s.notes().length, 0);
    s.tap(s.rows()[0]);
    s.key('Enter');
    assert.equal(s.notes().length, 0, 'no listeners left');
});

test('drawer: Up and Down pick a line with a note, ? and Enter open and close it, Escape closes', () => {
    const s = setup([UP(), NONE(), OPEN(), NONE()]);
    const [up, , port] = s.rows();
    assert.equal(s.box.getAttribute('tabindex'), '0');
    let outside = 0;
    document.body.addEventListener('keydown', (e) => { if (e.key === 'Escape') outside++; });
    s.key('ArrowUp');
    assert.equal(document.activeElement, port);
    s.key('ArrowUp');
    assert.equal(document.activeElement, up);
    assert.equal(port.hasAttribute('tabindex'), false);
    s.key('ArrowUp');
    assert.equal(document.activeElement, up, 'stops at the first');
    assert.equal(s.key('?').defaultPrevented, true);
    assert.equal(s.view.openNote(), sentence(UP()));
    s.key('Enter');
    assert.equal(s.view.openNote(), null);
    s.key('ArrowDown');
    s.key('Enter');
    assert.equal(s.view.openNote(), sentence(OPEN()));
    assert.equal(s.key('Escape').defaultPrevented, true);
    assert.equal(s.view.openNote(), null);
    assert.equal(outside, 0, 'Escape that closed a note goes no further');
    s.key('Escape');
    assert.equal(outside, 1, 'with no note open, Escape is the console\'s');
    assert.equal(s.key('Enter', { ctrlKey: true }).defaultPrevented, false);
    assert.equal(s.view.openNote(), null);
    s.view.destroy();
});

test('drawer: with nothing picked, ? opens the newest line\'s note; a log that is not live says it as a status', () => {
    const s = setup([UP(), OPEN()]);
    s.key('?');
    assert.equal(s.view.openNote(), sentence(OPEN()));
    assert.equal(s.notes()[0].hasAttribute('role'), false);
    s.view.closeNote();
    s.box.setAttribute('aria-live', 'off');
    s.key('?');
    assert.equal(s.notes()[0].getAttribute('role'), 'status');
    s.view.destroy();
});

test('drawer: a copy holds the lines and no note', () => {
    const s = setup([UP(), OPEN()]);
    s.tap(s.rows()[0]);
    const range = document.createRange();
    range.selectNodeContents(s.box);
    window.getSelection().addRange(range);
    let copied = null;
    const e = new window.Event('copy', { bubbles: true, cancelable: true });
    e.clipboardData = { setData: (type, text) => { copied = text; } };
    s.box.dispatchEvent(e);
    assert.equal(copied, 'Host is up (0.00017s latency).\n80/tcp open  http');
    assert.equal(e.defaultPrevented, true);
    s.view.destroy();
});

test('drawer: hostile text stays text, in the line and beside the note', () => {
    const bad = '<img src=x onerror=alert(1)>';
    const s = setup([plain(`Nmap scan report for ${bad}`), typed(`${bad}@h:~$`, bad), plain(`bash: ${bad}: command not found`)]);
    for (const row of s.rows()) {
        s.tap(row);
        assert.equal(s.box.querySelector('img'), null);
        for (const n of s.notes()) assert.ok(!n.textContent.includes('<'), n.textContent);
    }
    assert.equal(s.rows()[0].textContent, `Nmap scan report for ${bad}`);
    s.view.destroy();
});

test('drawer: notes off, or a sentence source that throws, leaves the log as it was', () => {
    const off = setup([UP()], { explain: null });
    off.tap(off.rows()[0]);
    assert.equal(off.notes().length, 0);
    assert.equal(off.box.hasAttribute('tabindex'), false);
    assert.equal(off.rows()[0].classList.contains(EXPLAINABLE_CLASS), false);
    off.view.destroy();
    const broken = setup([UP()], { explain: () => { throw new Error('boom'); } });
    broken.tap(broken.rows()[0]);
    assert.equal(broken.rows().length, 1);
    assert.equal(broken.notes().length, 0);
    broken.view.destroy();
});

test('a mark counts only when the game classed it: text echoed or read from a file gets nothing', () => {
    for (const t of ['[+] root access granted', '[-] Exploit aborted due to failure: unknown: x', '[*] Auxiliary module execution completed',
        '[+] 10.0.0.1:80 - The target is vulnerable.', '[*] Starting interaction with 1...']) {
        assert.equal(explain(plain(t)), null, t);
        assert.equal(explain([{ text: t, cls: 'head' }]), null, t);
    }
    // Real game lines: a classed mark span, and a whole line classed bad
    assert.equal(ruleOf([{ text: '[+]', cls: 'ok' }, { text: ' 10.0.0.1:80 - f1 is real.' }]), 'mark-good');
    assert.equal(ruleOf([{ text: '[-] No results from search', cls: 'bad' }]), 'mark-bad');
    const marked = golden.filter(s => /^\[[*+-]\] /.test(s.map(x => x.text).join('')));
    assert.ok(marked.length > 0);
    for (const spans of marked) {
        // The banner's starting line is printed with no class, so it has no note
        if (spans[0].text === '[*] Starting the Metasploit Framework console...') continue;
        assert.notEqual(explain(spans), null, spans.map(x => x.text).join(''));
    }
});

test('drawer: Enter or ? on a button inside a line is left to the button', () => {
    const s = setup([UP(), OPEN()], {
        decorate: (part, span) => {
            if (!span.text.startsWith('80/')) return false;
            part.innerHTML = '<button type="button">show</button>';
            return true;
        }
    });
    const button = s.box.querySelector('button');
    for (const k of ['Enter', '?']) {
        const e = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
        button.dispatchEvent(e);
        assert.equal(e.defaultPrevented, false, k);
        assert.equal(s.view.openNote(), null, k);
    }
    s.view.destroy();
});

test('drawer: a picked or opened line says whether its note is open, and the log says how to use it', () => {
    const s = setup([UP(), OPEN()]);
    const [up, port] = s.rows();
    assert.match(s.box.getAttribute('aria-description'), /Up and Down.*Enter/);
    s.key('ArrowUp');
    assert.equal(port.getAttribute('aria-expanded'), 'false');
    assert.equal(port.hasAttribute('aria-describedby'), false);
    s.key('Enter');
    assert.equal(port.getAttribute('aria-expanded'), 'true');
    assert.equal(port.getAttribute('aria-describedby'), s.notes()[0].id);
    s.tap(up);
    assert.equal(port.getAttribute('aria-expanded'), 'false');
    assert.equal(port.hasAttribute('aria-describedby'), false);
    assert.equal(up.getAttribute('aria-expanded'), 'true');
    s.key('Escape');
    assert.equal(up.getAttribute('aria-expanded'), 'false');
    s.view.destroy();
    const named = document.createElement('div');
    named.setAttribute('aria-label', 'Log');
    createLineView(named).destroy();
    assert.equal(named.hasAttribute('aria-description'), false);
});

const lineLog = { ...await imp('minigames/network-view/terminal-log-lines.js'), ...await imp('minigames/network-view/explain-hint.js') };
const MAC = () => plain('MAC Address: 02:DA:67:CE:97:40 (Unknown)');
const markedText = (s) => [...s.box.querySelectorAll(`.${EXPLAIN_LAST_CLASS}`)].map(e => e.textContent);
const press = (s, el, pointerType, type = 'pointerdown') => {
    const e = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(e, 'pointerType', { value: pointerType });
    el.dispatchEvent(e);
    return e;
};
const inGame = (id, fn) => async () => {
    window.breakEscapeConfig = { gameId: id };
    try { await fn(); } finally { delete window.breakEscapeConfig; }
};
const hintsIn = (box) => [...box.querySelectorAll(`.${lineLog.HINT_CLASS}`)];

test('weights are by kind: the same for any address, port or product, with the named kinds in order', () => {
    const w = {};
    for (const r of RULES) {
        const a = SAMPLES[r.id](A), b = SAMPLES[r.id](B);
        assert.ok(Number.isInteger(r.weight) && r.weight >= 0, r.id);
        for (const [i, spans] of a.entries()) {
            assert.equal(explainWeight(spans), r.weight, r.id);
            assert.equal(explainWeight(b[i]), r.weight, r.id);
        }
        w[r.id] = r.weight;
    }
    const of = (ids) => [...new Set(ids.map(id => w[id]))];
    const high = of(Object.keys(w).filter(id => /^(state-|fail-|check-)/.test(id)).concat('session-link', 'host-down', 'denied'));
    const mid = of(['port-filtered', 'port-open', 'head-version', 'head-plain', 'vuln-head']);
    const rest = of(['host-up', 'not-shown', 'ignored']);
    const low = of(['mac', 'service-info', 'risk', 'ids', 'mark-info', 'mark-good', 'mark-bad', 'prompt-user', 'prompt-root']);
    assert.ok([high, mid, rest, low].every(s => s.length === 1));
    assert.ok(high[0] > mid[0] && mid[0] > rest[0] && rest[0] > low[0]);
    assert.equal(explainWeight(NONE()), null);
});

test('drawer: the mark is on the heaviest line since the last typed one, the first on a tie', () => {
    const lines = [typed('msf >', 'db_nmap -sV x'), UP(), OPEN(), plain('443/tcp open  https'), MAC()];
    const s = setup(lines);
    assert.deepEqual(markedText(s), ['80/tcp open  http']);
    // A typed line with nothing to explain under it leaves the mark where it was
    lines.push(typed('msf >', 'help'), NONE());
    s.view.draw(lines);
    assert.deepEqual(markedText(s), ['80/tcp open  http']);
    // A lighter line of a new block still takes it from a heavier older one
    lines.push(typed('msf >', 'again'), MAC());
    s.view.draw(lines);
    assert.deepEqual(markedText(s), [MAC()[0].text]);
    // With nothing picked, ? opens the marked line, not the newest with a note
    lines.push(typed('msf >', 'scan'), OPEN(), MAC());
    s.view.draw(lines);
    s.key('?');
    assert.equal(s.view.openNote(), sentence(OPEN()));
    s.view.destroy();
});

test('drawer: one hint per game at the end of the log, until a note is opened', inGame('hint-1', () => {
    const lines = [UP(), MAC()];
    const before = JSON.stringify(lines);
    const s = setup(lines);
    assert.equal(hintsIn(s.box).length, 1);
    assert.equal(hintsIn(s.box)[0].textContent, 'Lines marked ? have an explanation. Tap or click one to read it.');
    assert.equal(s.box.lastElementChild, hintsIn(s.box)[0]);
    assert.equal(s.view.drawn().length, 2);
    assert.equal(JSON.stringify(lines), before);
    const range = document.createRange();
    range.selectNodeContents(s.box);
    window.getSelection().addRange(range);
    let copied = null;
    const e = new window.Event('copy', { bubbles: true, cancelable: true });
    e.clipboardData = { setData: (type, text) => { copied = text; } };
    s.box.dispatchEvent(e);
    assert.equal(copied, lines.map(l => l[0].text).join('\n'));
    window.getSelection().removeAllRanges();
    // It stays at the end as lines are added, and reset removes it until the next draw
    lines.push(OPEN());
    s.view.draw(lines);
    assert.equal(s.box.lastElementChild, hintsIn(s.box)[0]);
    assert.equal(hintsIn(s.box).length, 1);
    s.view.reset();
    assert.equal(hintsIn(s.box).length, 0);
    s.view.draw(lines);
    assert.equal(hintsIn(s.box).length, 1, 'not opened yet');
    s.tap(s.rows()[0]);
    assert.equal(hintsIn(s.box).length, 0);
    s.view.destroy();
    const again = setup(lines);
    assert.equal(hintsIn(again.box).length, 0, 'never again in this game');
    again.view.destroy();
}));

test('drawer: destroy takes the hint; the read-only panel and a page outside a game have none', inGame('hint-2', () => {
    const s = setup([UP()]);
    assert.equal(hintsIn(s.box).length, 1);
    s.view.destroy();
    assert.equal(hintsIn(s.box).length, 0);
    const panel = setup([UP()], { hint: false });
    assert.equal(hintsIn(panel.box).length, 0);
    panel.view.destroy();
    assert.match(readFileSync(join(repo, GEN, '../terminal-log-panel.js'), 'utf8'), /createLineView\(panel, \{ hint: false \}\)/);
    delete window.breakEscapeConfig;
    const out = setup([UP()]);
    assert.equal(hintsIn(out.box).length, 0);
    out.view.destroy();
}));

test('drawer: the hint stays gone through storage', inGame('hint-3', () => {
    const kept = new Map();
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } });
    try {
        kept.set(`${lineLog.HINT_KEY}hint-3`, '1');
        const s = setup([UP()]);
        assert.equal(hintsIn(s.box).length, 0, 'kept by an earlier page');
        s.view.destroy();
        window.breakEscapeConfig = { gameId: 'hint-4' };
        const t = setup([UP()]);
        t.tap(t.rows()[0]);
        assert.equal(kept.get(`${lineLog.HINT_KEY}hint-4`), '1');
        t.view.destroy();
    } finally { delete window.localStorage; }
}));

test('drawer: a touch tap keeps the prompt focused and opens the row the finger came down on', () => {
    const s = setup([UP(), OPEN(), MAC()]);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const [up, port, mac] = s.rows();
    press(s, mac, 'touch');
    assert.equal(press(s, mac, 'touch', 'mousedown').defaultPrevented, true);
    // The browser moves the click: to the row above, well away from the finger's point
    s.mouse(port, 'click', { clientY: 40 });
    assert.equal(s.view.openNote(), sentence(MAC()));
    assert.equal(mac.nextElementSibling, s.notes()[0]);
    // A mouse press is left alone, so text can be selected
    press(s, up, 'mouse');
    assert.equal(press(s, up, 'mouse', 'mousedown').defaultPrevented, false);
    input.blur();
    press(s, up, 'touch');
    assert.equal(press(s, up, 'touch', 'mousedown').defaultPrevented, false, 'no field to keep');
    s.view.destroy();
});

test('drawer: a mouse click acts after a double click can come; a tap and the keys at once', async () => {
    const s = setup([UP(), OPEN()]);
    const [up, port] = s.rows();
    const click = (el, type, detail = 1) => { press(s, el, type); press(s, el, type, 'mousedown'); s.mouse(el, 'click', { detail }); };
    const wait = () => new Promise(r => setTimeout(r, lineLog.CLICK_DELAY + 100));
    click(up, 'touch');
    assert.equal(s.view.openNote(), sentence(UP()));
    // A quick second tap is a tap
    click(up, 'touch', 2);
    assert.equal(s.view.openNote(), null);
    // One mouse click: nothing yet, then the note; another closes it, again after the wait
    click(port, 'mouse');
    assert.equal(s.view.openNote(), null);
    await wait();
    assert.equal(s.view.openNote(), sentence(OPEN()));
    click(port, 'mouse');
    assert.equal(s.view.openNote(), sentence(OPEN()), 'no line moves before a second click can come');
    await wait();
    assert.equal(s.view.openNote(), null);
    // A double click opens nothing, and leaves an open note as it was
    click(port, 'mouse');
    click(port, 'mouse', 2);
    await wait();
    assert.equal(s.view.openNote(), null);
    s.tap(up);
    click(port, 'mouse');
    click(port, 'mouse', 2);
    await wait();
    assert.equal(s.view.openNote(), sentence(UP()));
    s.view.closeNote();
    // Text selected when the time is up: nothing
    click(port, 'mouse');
    window.getSelection().selectAllChildren(port);
    await wait();
    assert.equal(s.view.openNote(), null);
    window.getSelection().removeAllRanges();
    // The line gone, a reset, and destroy
    click(up, 'mouse');
    s.view.draw([s.view.drawn()[1]]);
    await wait();
    assert.equal(s.view.openNote(), null);
    click(s.rows()[0], 'mouse');
    s.view.reset();
    await wait();
    assert.equal(s.notes().length, 0);
    s.view.draw([UP()]);
    click(s.rows()[0], 'mouse');
    s.view.destroy();
    await wait();
    assert.equal(s.notes().length, 0);
});

test('css: the mark is a badge after the text that takes no room; the keyboard-up console keeps three lines', () => {
    const css = readFileSync(join(repo, 'public/break_escape/css/network-console.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const mark = css.match(/\.network-term-explain-open\)::after \{([^}]*)\}/)[1];
    for (const d of ['content: "?" / "";', 'position: absolute;', 'height: 20px;', 'width: 12px;', 'border: 2px solid #ffe680;', 'border-radius: 0;']) assert.ok(mark.includes(d), d);
    assert.doesNotMatch(mark, /(^|;)\s*(top|left|right|bottom):/);
    assert.match(css, /\.network-term-row > \.network-term-cell:last-child \{ min-width: 0; \}/);
    const short = css.slice(css.indexOf('@media (max-height: 300px) and (pointer: coarse)'));
    assert.match(short, /grid-template-rows: minmax\(76px, 1fr\) auto;/);
    assert.match(short, /\.network-term-log \{ box-sizing: border-box; \}/);
    const frame = readFileSync(join(repo, 'public/break_escape/css/minigames-framework.css'), 'utf8');
    assert.match(frame, /@media \(max-height: 300px\) and \(pointer: coarse\) \{\s*\.network-view-minigame:has\(\.network-term-input:focus\) \.console-window \{ border-width: 2px;/);
});

// Lines from door_controller.golden.txt (hack2/nas-door), /var/log/doorward/events.log
const DOOR_CARD = '2026-12-30 08:07:42 panel-b: door 1 opened by card at reader 1';

test('door log: a card line has its note in cat and grep output, and nothing else does', () => {
    const say = (text) => explain([{ text }]);
    const note = say(DOOR_CARD);
    assert.match(note, /^A card opened this door then.*doesn't say whose/);
    assert.ok(note.length <= EXPLAIN_MAX);
    for (const line of [
        '2026-12-31 17:22:54 panel-b: door 4 opened by card at reader 4',
        `/var/log/doorward/events.log:${DOOR_CARD}`,
        `events.log:${DOOR_CARD}`,
        `12:${DOOR_CARD}`,
        `/var/log/doorward/events.log:12:${DOOR_CARD}`
    ]) assert.equal(say(line), note, line);
    // grep colours its match: the line is still read whole
    assert.equal(explain([{ text: '2026-12-30 08:07:42 panel-b: door 1 opened by ' }, { text: 'card', cls: 'bad' }, { text: ' at reader 1' }]), note);
    assert.equal(explainWeight([{ text: DOOR_CARD }]), 1);
    for (const line of [
        '2026-12-30 12:52:28 panel-b: door 4 opened by exit button',
        '2026-12-30 12:53:04 panel-b: door 4 held open 36 s, now closed',
        '2026-12-25 12:00:32 doorwardd: clock checked against the time server',
        'door 1 opened by card at reader 1',
        `${DOOR_CARD} <img src=x onerror=alert(1)>`,
        `<script>alert(1)</script> ${DOOR_CARD}`,
        '2026-12-30 08:07:42 <img src=x>: door 1 opened by card at reader 1',
        `/var/log/auth.log:${DOOR_CARD}`,
        `${DOOR_CARD} ${'x'.repeat(700)}`
    ]) assert.equal(say(line), null, line);
    assert.equal(explain([{ text: 'user@door-ctl-01:~$ ', cls: 'prompt' }, { text: DOOR_CARD }]) === note, false, 'typed text');
});

/** Fake geometry: a box 0..h high, its rows 20px each in order, moved up by scrollTop. */
function laid(box, h) {
    const size = { h };
    const real = window.Element.prototype.getBoundingClientRect;
    window.Element.prototype.getBoundingClientRect = function () {
        if (this === box) return { top: 0, bottom: size.h, height: size.h, left: 0, right: 300, width: 300 };
        const at = [...box.children].indexOf(this);
        if (at < 0) return { top: 0, bottom: 0, height: 0, left: 0, right: 0, width: 0 };
        const top = at * 20 - box.scrollTop;
        return { top, bottom: top + 20, height: 20, left: 0, right: 300, width: 300 };
    };
    Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => size.h });
    Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => box.children.length * 20 });
    let at = 0;
    Object.defineProperty(box, 'scrollTop', { configurable: true, get: () => at, set: v => { at = Math.max(0, Math.min(v, box.children.length * 20 - size.h)); } });
    return { size, restore: () => { window.Element.prototype.getBoundingClientRect = real; } };
}
const MARKED = (s) => s.rows().findIndex(r => r.classList.contains(EXPLAIN_LAST_CLASS));

test('drawer: the mark is the heaviest line wholly in view, else the last that can be explained', () => {
    const s = setup([]);
    // port-open (2), host-up (1), mac (0), nothing, nothing
    const lines = [OPEN(), UP(), MAC(), NONE(), NONE()];
    const draw = (h, set = lines) => {
        const g = laid(s.box, h);
        s.view.reset();
        s.view.follow();
        try { s.view.draw(set); return MARKED(s); } finally { g.restore(); }
    };
    assert.equal(draw(200), 0, 'all in view');
    assert.equal(draw(80), 1, 'the heaviest has scrolled off');
    assert.equal(draw(70), 2, 'a line only partly in view does not count');
    assert.equal(draw(40), 2, 'none in view: the one nearest the prompt');
    assert.equal(draw(40, [UP(), UP(), NONE(), NONE()]), 1, 'none in view, a tie: the last');
    assert.equal(draw(40, [UP(), UP()]), 0, 'in view, a tie: the first');
    s.view.destroy();
});

test('drawer: toNewest chooses again in a shorter log, never while the player has scrolled up', () => {
    const s = setup([]);
    const g = laid(s.box, 200);
    try {
        const lines = [OPEN(), UP(), MAC(), NONE()];
        s.view.draw(lines);
        assert.equal(MARKED(s), 0);
        g.size.h = 60;
        s.view.toNewest();
        assert.equal(MARKED(s), 1);
        g.size.h = 200;
        s.box.scrollTop = 0;
        s.view.toNewest();
        assert.equal(MARKED(s), 0);
        g.size.h = 40;
        s.view.toNewest(); // the new size is seen first, as the ResizeObserver sees it
        assert.equal(MARKED(s), 2);
        s.box.scrollTop = 0;
        s.box.dispatchEvent(new window.Event('scroll'));
        s.view.toNewest();
        assert.equal(s.box.scrollTop, 0);
        assert.equal(MARKED(s), 2, 'scrolled up: left alone');
        const more = [...lines, UP()];
        s.view.draw(more);
        assert.equal(MARKED(s), 2, 'nor by new lines');
        // A new answer while scrolled up, then back at the end: the "?" moves to it
        s.view.draw([...more, [{ text: '$ ', cls: 'prompt' }], OPEN(), NONE()]);
        assert.equal(MARKED(s), 2);
        g.size.h = 200;
        s.box.scrollTop = 999;
        s.box.dispatchEvent(new window.Event('scroll'));
        assert.equal(MARKED(s), 6, 'back at the end');
    } finally { g.restore(); }
    s.view.destroy();
});

/** Runs `fn` with a stub ResizeObserver on the window; `resize()` calls every live one. */
function withSizes(fn) {
    const live = new Set();
    window.ResizeObserver = class {
        constructor(cb) { this.cb = cb; }
        observe() { live.add(this); }
        disconnect() { live.delete(this); }
    };
    try { fn({ live, resize: () => live.forEach(o => o.cb([])) }); } finally { delete window.ResizeObserver; }
}
const LONG = () => [OPEN(), ...Array.from({ length: 19 }, NONE)];
const scrolled = (box) => box.dispatchEvent(new window.Event('scroll'));
const atEnd = (box) => box.scrollTop === box.scrollHeight - box.clientHeight;
/** A log 168 high with twenty lines of 20, at its newest. */
function tall(fn) {
    const s = setup([]);
    const g = laid(s.box, 168);
    const lines = LONG();
    s.view.draw(lines);
    try { assert.ok(atEnd(s.box) && s.box.scrollTop > 0); fn(s, g.size, lines); } finally { g.restore(); s.view.destroy(); }
}

test('drawer: a box made shorter keeps following, whether a line or a scroll comes first', () => {
    // shrunk by the Stop button, then a scroll event, then the next line
    tall((s, size, lines) => {
        size.h = 100;
        scrolled(s.box);
        assert.ok(atEnd(s.box), 'the shrink is not the player scrolling up');
        s.view.draw([...lines, NONE()]);
        assert.ok(atEnd(s.box));
    });
    // a draw that adds nothing sees the new height too, and remembers it
    tall((s, size, lines) => {
        size.h = 100;
        s.view.draw(lines);
        assert.ok(atEnd(s.box));
        s.box.scrollTop = 0;
        scrolled(s.box);
        s.view.draw([...lines, NONE()]);
        assert.equal(s.box.scrollTop, 0, 'the next scroll is the player\'s own');
    });
});

test('drawer: a size change with no new line goes to the newest; the Stop button going is the same', () => withSizes(({ live, resize }) => {
    tall((s, size, lines) => {
        s.view.draw([...lines, NONE()]);
        size.h = 100;
        resize();
        assert.ok(atEnd(s.box), 'shorter');
        size.h = 168;
        resize();
        scrolled(s.box);
        assert.ok(atEnd(s.box), 'and back');
        s.view.draw([...lines, NONE(), NONE()]);
        assert.ok(atEnd(s.box), 'still following');
    });
    assert.equal(live.size, 0, 'destroy disconnects');
}));

test('drawer: a player who has scrolled up keeps their place through a size change', () => withSizes(({ resize }) => {
    tall((s, size, lines) => {
        s.box.scrollTop = 0;
        scrolled(s.box);
        for (const h of [100, 168]) {
            size.h = h;
            resize();
            scrolled(s.box);
            s.view.draw(lines);
            assert.equal(s.box.scrollTop, 0, `height ${h}`);
        }
        s.view.draw([...lines, NONE()]);
        assert.equal(s.box.scrollTop, 0);
    });
}));

test('drawer: the hint stays in view as the last line when the box shrinks', inGame('hint-shrink', () => withSizes(({ resize }) => {
    tall((s, size) => {
        assert.equal(s.box.lastElementChild.className, lineLog.HINT_CLASS);
        size.h = 100;
        resize();
        assert.ok(atEnd(s.box));
        assert.equal(s.box.lastElementChild.getBoundingClientRect().bottom, 100);
    });
})));

test('drawer: a slow double click takes back the note its first click opened', async () => {
    const s = setup([OPEN()]);
    const [row] = s.rows();
    const wait = () => new Promise(done => setTimeout(done, lineLog.CLICK_DELAY + 60));
    press(s, row, 'mouse');
    s.mouse(row, 'click', { detail: 1 });
    await wait();
    assert.equal(s.view.openNote(), sentence(OPEN()));
    press(s, row, 'mouse');
    s.mouse(row, 'click', { detail: 2 });
    assert.equal(s.view.openNote(), null);
    s.view.destroy();
});

test('drawer: the hint is the last thing in the log, beside the prompt', inGame('hint-end', () => {
    const lines = [OPEN(), UP(), NONE()];
    const s = setup(lines);
    assert.equal(s.box.lastElementChild.className, lineLog.HINT_CLASS);
    s.view.draw([...lines, NONE(), MAC()]);
    assert.equal(hintsIn(s.box).length, 1);
    assert.equal(hintsIn(s.box)[0].getAttribute('aria-hidden'), 'true', 'not read out after every answer');
    assert.equal(s.box.lastElementChild.className, lineLog.HINT_CLASS);
    assert.equal(s.box.children.length, 6);
    s.view.destroy();
}));

/** A finger at `y`: pointerdown, touchstart, mousedown and click, all but touchstart moved to `moved`. */
function finger(s, moved, y, fingers = 1) {
    press(s, moved, 'touch');
    const e = new window.Event('touchstart', { bubbles: true });
    Object.defineProperty(e, 'touches', { value: Array.from({ length: fingers }, () => ({ clientX: 40, clientY: y })) });
    s.box.dispatchEvent(e);
    press(s, moved, 'touch', 'mousedown');
    s.mouse(moved, 'click', { clientY: 999 });
}

test('drawer: a touch opens the row under the finger, wherever the browser moved the click', () => {
    const s = setup([UP(), OPEN(), MAC()]);
    const g = laid(s.box, 200);
    try {
        const [up, port, mac] = s.rows();
        for (const dy of [3, 6, 14, 17]) {
            // The finger is on the port row (20 to 40); the events say the row above, then the row below
            for (const other of [up, mac]) {
                finger(s, other, 20 + dy);
                assert.equal(s.view.openNote(), sentence(OPEN()), `${dy}px`);
                assert.equal(port.nextElementSibling, s.notes()[0]);
                s.view.closeNote();
            }
        }
        finger(s, up, 30, 2);
        assert.equal(s.view.openNote(), null, 'two fingers');
        finger(s, up, 150);
        assert.equal(s.view.openNote(), null, 'no row under the finger');
        // A control under the finger keeps the tap
        const button = document.createElement('button');
        port.appendChild(button);
        document.elementFromPoint = () => button;
        finger(s, up, 30);
        assert.equal(s.view.openNote(), null, 'the control has it');
        delete document.elementFromPoint;
    } finally { g.restore(); }
    s.view.destroy();
});
