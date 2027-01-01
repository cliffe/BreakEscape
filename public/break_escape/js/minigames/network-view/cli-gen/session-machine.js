/**
 * SESSION MACHINE (hack1 stage 1)
 * ===============================
 * What is on a made-up machine a session lands on: its kind (office PC, file server, web server, database,
 * printer, camera, router, unknown), a small believable file tree for that kind, and the facts the shell's
 * tools read (processes, sockets, mounts, env, logins, groups, cron, sudo, uptime). Built from the row, the
 * caller's address book and `opts.env.when` only, seeded by the host seed, the same every time.
 *
 * Everything here is scenery. No secret, key, hash-like text, person other than the session's own account,
 * odd hour, removal, transfer or local flaw. Services come from the row's scanned services only: an
 * unscanned row shows none. Every fixed line is in TEMPLATES. Pure: no DOM, storage, clock or random source.
 *
 * To add a kind (stage 5: tills, NAS, weather station), add an entry to KINDS: its words and ports pick it;
 * its folders, processes, groups, disks and files dress it.
 */
import { cleanText } from './clean-text.js';
import { serviceCli } from './defaults.js';

const isObj = (o) => o !== null && typeof o === 'object';
const str = (v, n = 256) => (typeof v === 'string' ? v.slice(0, n) : '');
const fill = (t, values) => t.replace(/<(\w+)>/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : m));

// ---------------------------------------------------------------------------------------------
// Fixed text
// ---------------------------------------------------------------------------------------------

const T = Object.freeze({
    hosts: '<address><host>',
    osRelease: ['PRETTY_NAME="<os> <version>"', 'NAME="<os>"', 'VERSION_ID="<version>"', 'VERSION="<version>"', 'ID=brackmoor'],
    passwd: '<name>:x:<uid>:<gid>:<gecos>:<home>:<shell>',
    group: '<name>:x:<gid>:<members>',
    // The first bytes of a program file, as far as text goes
    binary: 'ELF',
    bashrc: [
        '# ~/.bashrc: read by every interactive bash shell.', '', '# Scripts and other non-interactive shells stop here',
        'case $- in', '    *i*) ;;', '      *) return;;', 'esac', '', 'HISTCONTROL=ignoreboth', 'shopt -s histappend',
        'HISTSIZE=<size>', 'HISTFILESIZE=<filesize>', 'shopt -s checkwinsize', '',
        "PS1='${debian_chroot:+($debian_chroot)}\\u@\\h:\\w\\$ '", '', "alias ls='ls --color=auto'", "alias grep='grep --color=auto'"
    ],
    bashrcExtra: ["alias ll='ls -alF'", "alias la='ls -A'", "alias l='ls -CF'", 'export EDITOR=<editor>'],
    profile: [
        '# ~/.profile: read once, when you log in.', '', '# bash also reads the settings in .bashrc',
        'if [ -n "$BASH_VERSION" ]; then', '    if [ -f "$HOME/.bashrc" ]; then', '        . "$HOME/.bashrc"', '    fi', 'fi', '',
        '# your own programs in ~/.local/bin come first on the PATH', 'if [ -d "$HOME/.local/bin" ] ; then',
        '    PATH="$HOME/.local/bin:$PATH"', 'fi'
    ],
    bashLogout: ['# ~/.bash_logout: read when the login shell ends.', '', '# leave a clear screen behind', '[ "$SHLVL" = 1 ] && clear'],
    editor: 'SELECTED_EDITOR="/usr/bin/<editor>"',
    userDirs: ['XDG_DESKTOP_DIR="$HOME/Desktop"', 'XDG_DOWNLOAD_DIR="$HOME/Downloads"', 'XDG_DOCUMENTS_DIR="$HOME/Documents"',
        'XDG_MUSIC_DIR="$HOME/Music"', 'XDG_PICTURES_DIR="$HOME/Pictures"', 'XDG_VIDEOS_DIR="$HOME/Videos"'],
    fstab: ['# /etc/fstab: the disks mounted at boot', '#', '# device  mount point  type  options  dump  pass'],
    fstabLine: '<source>  <target>  <type>  <options>  0  <pass>',
    resolv: ['nameserver 127.0.0.53', 'options edns0 trust-ad', 'search .'],
    timezone: 'Europe/London',
    issue: '<os> <version> \\n \\l',
    motd: ['', 'Welcome to <os>.', 'Each package\'s licence is in its folder under /usr/share/doc.', ''],
    crontab: [
        '# /etc/crontab: jobs cron runs for the whole machine', 'SHELL=/bin/sh', 'PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin', '',
        '# minute  hour  day  month  weekday  user  command',
        '17 *\t* * *\troot\tcd / && run-parts --report /etc/cron.hourly',
        '25 6\t* * *\troot\ttest -x /usr/sbin/anacron || { cd / && run-parts --report /etc/cron.daily; }',
        '47 6\t* * 7\troot\ttest -x /usr/sbin/anacron || { cd / && run-parts --report /etc/cron.weekly; }',
        '52 6\t1 * *\troot\ttest -x /usr/sbin/anacron || { cd / && run-parts --report /etc/cron.monthly; }'
    ],
    sudoers: ['#', '# Edit this file with visudo only: it checks the rules before saving.', '#',
        'Defaults\tenv_reset', 'Defaults\tmail_badpass',
        'Defaults\tsecure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"', '',
        '# Who may run what', 'root\tALL=(ALL:ALL) ALL', '', '@includedir /etc/sudoers.d'],
    sysctl: ['# /etc/sysctl.conf: kernel settings applied at boot', 'net.ipv4.ip_forward=1', 'net.ipv4.conf.all.rp_filter=1'],
    sshd: ['# <product>', 'Include /etc/ssh/sshd_config.d/*.conf', '', 'Port <port>', 'KbdInteractiveAuthentication no', 'UsePAM yes',
        'X11Forwarding no', 'PrintMotd no', 'AcceptEnv LANG LC_*', 'Subsystem\tsftp\t/usr/lib/openssh/sftp-server'],
    conf: ['# <product>', '# Local changes go in <daemon>.conf.d/', '', '[server]', 'user = <user>', 'workers = <workers>'],
    confListen: 'listen = 0.0.0.0:<port>',
    confKind: { spool: 'spool = /var/spool/<daemon>', stream_path: 'stream_path = /live', interfaces: 'interfaces = lan0 wan0',
        data_dir: 'data_dir = /var/lib/<daemon>', document_root: 'document_root = /var/www/html', share_root: 'share_root = /srv/share' },
    confLog: ['', '[logging]', 'file = <log>', 'level = info'],
    proc: {
        version: 'Linux version <kernel> #1 SMP PREEMPT_DYNAMIC <os> x86_64',
        cpu: ['processor\t: <n>', 'vendor_id\t: GenuineIntel', 'cpu family\t: 6', 'model name\t: Virtual x86_64 CPU @ <ghz>GHz',
            'cpu MHz\t\t: <mhz>.000', 'cache size\t: <cache> KB', 'cpu cores\t: <cores>', 'flags\t\t: fpu vme de pse tsc msr pae mce cx8 apic sep mtrr pge mca cmov lm', ''],
        mem: '<name>:<value> kB',
        uptime: '<up> <idle>',
        loadavg: '<a> <b> <c> 1/<count> <last>',
        mounts: '<source> <target> <type> <options> 0 0'
    },
    syslog: '<stamp><host> <proc>[<pid>]: <msg>',
    kernel: '<stamp><host> kernel: [<mono>] <msg>',
    msg: {
        linux: 'Linux version <kernel> #1 SMP PREEMPT_DYNAMIC <os> x86_64',
        cmdline: 'Command line: BOOT_IMAGE=/boot/vmlinuz-<kernel> root=/dev/sda1 ro quiet',
        memory: 'Memory: <kb>K available',
        ext4: 'EXT4-fs (sda1): mounted filesystem with ordered data mode. Quota mode: none.',
        fsck: '/dev/sda1: clean, <a>/<b> files, <c>/<d> blocks',
        started: 'Started <unit>.',
        starting: 'Starting <unit>...',
        finished: 'Finished <unit>.',
        deactivated: '<unit>.service: Deactivated successfully.',
        reached: 'Reached target <unit>.',
        timesync: 'Initial clock synchronization to <date>.',
        rsyslog: '[origin software="rsyslogd" swVersion="<v>" x-pid="<pid>"] start',
        session: 'New session <n> of user <user>.',
        cronRun: '(root) CMD (   cd / && run-parts --report /etc/cron.hourly)',
        pamOpen: 'pam_unix(cron:session): session opened for user root(uid=0) by (uid=0)',
        pamClose: 'pam_unix(cron:session): session closed for user root',
        own: 'pam_unix(<via>:session): session opened for user <user>(uid=<uid>) by (uid=0)'
    },
    units: ['Journal Service', 'Regular background program processing daemon', 'System Logging Service',
        'Network Time Synchronization', 'Daily apt download activities', 'Daily apt upgrade and clean activities',
        'Daily Cleanup of Temporary Directories', 'Rotate log files', 'Daily man-db regeneration', 'Secure Shell server',
        '<product> service', 'Multi-User System', 'Login Service', 'Network Service'],
    unitIds: ['apt-daily', 'apt-daily-upgrade', 'systemd-tmpfiles-clean', 'logrotate', 'man-db'],
    svcLog: '<stamp>[info] <msg>',
    svcMsg: ['<product> starting', 'configuration loaded from <conf>', 'listening on 0.0.0.0:<port>', '<n> workers ready',
        'housekeeping finished in <n> ms', 'log file reopened', 'health check ok'],
    dpkg: '<stamp><msg>',
    dpkgMsg: ['startup archives unpack', 'status installed <pkg>:amd64 <version>', 'configure <pkg>:amd64 <version> <version>',
        'trigproc man-db:amd64 <version> <none>'],
    aptHistory: ['Start-Date: <date>', 'Commandline: /usr/bin/unattended-upgrade', 'Upgrade: <pkg>:amd64 (<old>, <new>)', 'End-Date: <date>', ''],
    indexHtml: ['<!DOCTYPE html>', '<html lang="en">', '<head>', '<meta charset="utf-8">', '<title><product></title>', '</head>', '<body>',
        '<h1><product></h1>', '<p>This site is working.</p>', '</body>', '</html>'],
    readme: ['Shared <topic>. Save a copy to your own folder before editing.', 'Older versions are kept in the archive folder.'],
    version: '<product> <version>',
    // Windows
    winHosts: ['# hosts: names this computer looks up here before it asks DNS', '#', '# One entry a line: the address, a space, then the name.', '#'],
    winNetworks: ['# networks: names for local network numbers', '#', '# name  number', '#', 'loopback                 127'],
    winServices: ['# services: the usual port for each network service', '#', '# name  port/protocol', '#'],
    winService: '<name><port>/<proto>',
    winProtocol: ['# protocol: internet protocol numbers', '#', '# name  number  alias  # what it is', '',
        'ip       0     IP       # Internet protocol', 'icmp     1     ICMP     # Internet Control Message Protocol',
        'tcp      6     TCP      # Transmission Control Protocol', 'udp      17    UDP      # User Datagram Protocol',
        'ipv6     41    IPv6     # Internet protocol IPv6', 'icmpv6   58    ICMPv6   # Internet Control Message Protocol for IPv6'],
    systemIni: ['; older programs read their settings here', '[drivers]', 'timer=timer.drv', '', '[boot]', 'shell=explorer.exe'],
    updateLog: ['Update history on this build is kept in the event log, not in this file.'],
    dism: '<stamp>, Info                  DISM   <msg>',
    dismMsg: ['Image servicing: PID=<pid> TID=<tid> loading providers from the local store',
        'Image servicing: PID=<pid> TID=<tid> servicing session closed'],
    setupapi: ['[Device setup log]', '     OS Version = 10.0.<build>', '     Service Pack = 0.0', '     Suite = 0x0100', '     ProductType = 1',
        '     Architecture = amd64', '', '[BeginLog]', '', '[Boot Session: <stamp>.500]', '<<<  Section end <stamp>.812', '<<<  [Exit status: SUCCESS]'],
    setupact: '<stamp>, Info                  <msg>',
    setupactMsg: ['Setup   specialize pass started', 'Setup   applying settings for this computer', 'Setup   specialize pass complete'],
    winReadme: ['<product> <version>', 'Settings are read from the .ini file in this folder when the service starts.'],
    winIni: ['; settings kept for older programs', '[fonts]', '[extensions]', '[files]', '[Mail]', 'MAPI=1'],
    winIniConf: ['; <product>', '[Service]', 'Name=<product>', 'Workers=<workers>', '[Network]', 'Port=<port>', '[Logging]', 'Path=<log>', 'Level=Info'],
    winSvcLog: '<stamp> INFO  <msg>',
    cbs: '<stamp>, Info                  CBS    <msg>',
    cbsMsg: ['Servicing start-up begins.', 'Servicing stack v<version> loaded from <path>',
        'Servicing start-up done.', 'Servicing main loop started.', 'Servicing service running.',
        'Nothing queued for start-up.',
        'Servicing main loop ended.', 'Session <n> opened by the update client.'],
    firewall: ['#Version: 1.5', '#Software: host firewall', '#Time Format: Local',
        '#Fields: date time action protocol src-ip dst-ip src-port dst-port size tcpflags tcpsyn tcpack tcpwin icmptype icmpcode info path'],
    // Kinds with their own dressing (KIND_DRESS): a job file each kind's package puts in /etc/cron.d
    cronD: ['# /etc/cron.d/<name>: jobs the <product> package runs', 'SHELL=/bin/sh',
        'PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin', '', '# minute  hour  day  month  weekday  user  command'],
    cronJob: '<when>\t<user>\t<command>',
    kindLog: '<stamp><prog>: <msg>',
    // A shop till: the lane program, its devices, the day's receipts journal
    till: {
        lane: ['# <product> <version>: settings for this lane', '# Shop-wide settings come from the back office at each sync', '',
            '[lane]', 'number = <lane>', 'currency = GBP', 'vat_rates = 20.0 5.0 0.0', 'receipt_footer = Thank you for shopping with us', '',
            '[devices]', 'printer = /dev/ttyS0', 'drawer = printer', 'scanner = /dev/ttyACM0', 'customer_display = /dev/ttyS1', '',
            '[sync]', 'interval = <interval>', 'spool = /var/spool/tallowgate', '', '[logging]', 'dir = /var/log/tallowgate', 'level = info'],
        float: ['# Opening float for lane <lane>, counted at the start of each shift', 'float = <float>.00', 'notes = 20 10 5',
            'coins = 2.00 1.00 0.50 0.20 0.10 0.05 0.02 0.01'],
        pluHead: 'code,item,price,vat_rate',
        plu: '<code>,<item>,<price>,<vat>',
        items: [['Tea', '1.80', '20.0'], ['Coffee', '2.40', '20.0'], ['Hot chocolate', '2.60', '20.0'], ['Bottled water', '1.20', '20.0'],
            ['Orange juice', '1.90', '20.0'], ['Sandwich', '3.95', '0.0'], ['Sausage roll', '2.10', '20.0'], ['Flapjack', '1.75', '0.0'],
            ['Crisps', '1.10', '20.0'], ['Chocolate bar', '1.25', '20.0'], ['Newspaper', '2.20', '0.0'], ['Postcard', '0.80', '20.0'],
            ['First class stamp', '1.65', 'exempt'], ['Umbrella', '9.99', '20.0'], ['Tote bag', '0.50', '20.0'], ['Pint of milk', '0.75', '0.0']],
        receiptsHead: '# Lane <lane> receipts for <date>: time, receipt, items, total, paid by',
        sale: '<time>  R<receipt>  <items> item(s)  £<total>  <tender>',
        tender: ['card', 'card', 'card', 'contactless', 'contactless', 'cash'],
        posd: ['<product> <version> starting on lane <lane>', 'price list loaded: <n> items', 'shift opened, float counted',
            'sync: <n> sales sent to the back office', 'price list updated from the back office: <n> items', 'end of day: <n> sales, totals printed'],
        periphd: ['receipt printer ready on /dev/ttyS0', 'barcode scanner ready on /dev/ttyACM0', 'customer display ready on /dev/ttyS1',
            'receipt paper low: change the roll', 'receipt paper roll changed'],
        units: ['<product> lane', '<product> devices', 'Display manager']
    },
    // A network storage box: a two-disk mirror, its shares and the disk health watcher. The volume is mounted where
    // a scanned file service's share_root already points (T.confKind), so the two agree.
    nas: {
        volumes: ['# <product> <version>: volumes and disks', '', '[volume1]', 'device = /dev/md0', 'level = raid1', 'disks = /dev/sdb1 /dev/sdc1',
            'mount = /srv/share', 'scrub = first Monday of the month, 09:30', '', '[diskwatch]', 'interval = 300', 'temperature_alert = 55', '',
            '[logging]', 'dir = /var/log/cobblestack', 'level = info'],
        sharesHead: ['# <product>: shared folders on volume1, one section each', ''],
        share: ['[<name>]', 'path = /srv/share/<name>', 'comment = <comment>', 'read only = <ro>', 'valid users = @users', ''],
        shares: [['office', 'Office documents', 'documents'], ['scans', 'From the office scanner', 'scans'],
            ['archive', 'Older years, kept read only', 'archive'], ['photos', 'Photos from events', 'photos']],
        mdadm: ['# mdadm.conf: the arrays to put together at boot', 'HOMEHOST <system>', 'MAILADDR root', 'DEVICE /dev/sdb1 /dev/sdc1',
            'ARRAY /dev/md0 metadata=1.2 name=<host>:0'],
        smartd: ['# smartd: which disks to watch and when to test them', 'DEVICESCAN -a -o on -S on -s (S/../.././12|L/../../6/13) -m root'],
        mdstat: ['Personalities : [raid1] ', 'md0 : active raid1 sdc1[1] sdb1[0]', '      <blocks> blocks super 1.2 [2/2] [UU]',
            '      bitmap: <pages>/<total> pages [<kb>KB], 65536KB chunk', '', 'unused devices: <none>'],
        mdCheck: '      [<bar>]  check = <pct>% (<done>/<blocks>) finish=<min>min speed=<speed>K/sec',
        volmgr: ['<product> <version> starting', 'volume1 assembled: raid1, 2 of 2 disks in sync', 'volume1 mounted at /srv/share',
            'share list loaded: <n> shares', 'space check: volume1 <n>% used', 'scrub of md0 started', 'scrub of md0 finished: no mismatches found'],
        diskwatch: ['<disk>: <t> C, health PASSED, <h> power-on hours', 'daily report written'],
        units: ['<product> volumes', '<product> disk watch', 'MD array monitor', 'Self Monitoring and Reporting Technology (SMART) Daemon']
    },
    // An access reader controller: the panel program, the reader bus, door relays and the events log. Door names are
    // generic and the panel id a letter, so nothing here reads as a mission's room or a door code.
    door: {
        conf: ['# <product> <version>: panel settings', '', '[panel]', 'id = <panel>', 'doors = <doors>', 'reader_bus = /dev/ttyS1',
            'cards = /var/lib/doorward/cards.db', 'doors_file = /etc/doorward/doors.conf', 'schedules = /etc/doorward/schedules.conf',
            'holidays = /etc/doorward/holidays.conf', '', '[events]', 'file = /var/log/doorward/events.log', 'keep_days = 90', '',
            '[logging]', 'file = /var/log/doorward/doorwardd.log', 'level = info'],
        doorsHead: ['# One section a door: its reader, the relay that frees the strike and the inputs it watches', ''],
        door: ['[door <n>]', 'name = <name>', 'reader = <n>', 'strike_relay = <n>', 'door_contact = input <contact>', 'exit_button = input <button>',
            'unlock_seconds = 5', 'held_open_after = 30', ''],
        names: ['Front entrance', 'Inner corridor', 'Rear exit', 'Stairwell'],
        schedules: ['# When a door stays unlocked without a card. Outside these times every door needs one.', '',
            '[office hours]', 'days = Mon-Fri', 'from = 08:30', 'to = 17:30', 'doors = 1', 'except = holidays'],
        holidaysHead: ['# Bank holidays in England and Wales: office hours do not apply on these days', '# date        name'],
        holiday: '<year>-<month>-<day>  <name>',
        holidayNames: ['New Year\'s Day', 'Good Friday', 'Easter Monday', 'Early May bank holiday', 'Spring bank holiday',
            'Summer bank holiday', 'Christmas Day', 'Boxing Day', '<name> (substitute day)'],
        daemon: ['<product> <version> starting, panel <panel>', '<doors> doors, <doors> readers on /dev/ttyS1', 'reader <n> online',
            'card list loaded: <n> cards', 'office hours began: door 1 unlocked', 'office hours ended: door 1 locked', 'clock checked against the time server'],
        event: ['door <n> opened by card at reader <n>', 'door <n> opened by exit button', 'door <n> held open <s> s, now closed'],
        units: ['<product> panel', '<product> reader bus', '<product> door inputs and relays']
    }
});

/** Every fixed line this module can write. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze((function flat(v) {
    if (typeof v === 'string') return [v];
    return (Array.isArray(v) ? v : Object.values(v)).flatMap(flat);
})(T));

// ---------------------------------------------------------------------------------------------
// Numbers and times: seeded, and from env.when only
// ---------------------------------------------------------------------------------------------

/** A seeded stream of numbers for one host and one purpose. */
function rng(seed, salt) {
    let a = seed >>> 0;
    for (const ch of salt) a = Math.imul(a ^ ch.codePointAt(0), 0x01000193) >>> 0;
    const next = () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    return { next, int, pick: (list) => list[Math.floor(next() * list.length)], chance: (p) => next() < p };
}

/**
 * The machine's clock, the same for every reading between reboots. Boots fall on fixed days 28 days apart (the
 * phase seeded), on a working morning; the one in use is the latest at least a day before `now`, so uptime runs
 * 1 to 28 days and the boot moves only when the next one comes round. `onDay(abs, salt)` gives a day's own stream
 * (days since 1970), so a dated line for a given day reads the same whenever it is shown. `login` is `since`
 * (the session's start) when given, else a few minutes before `now`.
 */
function timeline(seed, now, since) {
    const nowDay = now === null ? 0 : Math.floor(now / 86400);
    const phase = rng(seed, 'boot').int(0, 27);
    const cycle = Math.floor((nowDay - 1 - phase) / 28);
    const bootDay = phase + 28 * cycle;
    const boot = bootDay * 86400 + rng(seed, `boot:${cycle}`).int(8 * 3600, 9 * 3600 + 3599);
    const upDays = nowDay - bootDay;
    const onDay = (abs, salt) => {
        const r = rng(seed, `${salt}:${abs}`);
        return { r, at: (lo = 8, hi = 17) => abs * 86400 + r.int(lo * 3600, hi * 3600 + 3599) };
    };
    const uptimeSeconds = now === null ? upDays * 86400 + rng(seed, 'uptime').int(3600, 30000) : now - boot;
    const login = now === null ? 0 : since !== null && since <= now && since > boot ? since : now - rng(seed, 'login').int(60, 900);
    return { nowDay, bootDay, boot, upDays, uptimeSeconds, login, onDay, ago: (d, salt) => onDay(nowDay - d, salt) };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');

// Days since 1970-01-01 for a civil date, and back (proleptic Gregorian)
function daysFrom(y, m, d) {
    const yy = m <= 2 ? y - 1 : y;
    const era = Math.floor(yy / 400);
    const yoe = yy - era * 400;
    const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}
function civil(z) {
    z += 719468;
    const era = Math.floor(z / 146097);
    const doe = z - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153);
    const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp + (mp < 10 ? 3 : -9);
    return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

/** `env.when` as seconds since 1970, or null. */
export function clockOf(opts) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(opts?.env?.when ?? '').slice(0, 64));
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31 || +m[4] > 23 || +m[5] > 59) return null;
    return daysFrom(+m[1], +m[2], +m[3]) * 86400 + +m[4] * 3600 + +m[5] * 60 + (m[6] ? Math.min(+m[6], 59) : 0);
}

function partsOf(t) {
    const { y, m, d } = civil(Math.floor(t / 86400));
    const s = ((t % 86400) + 86400) % 86400;
    return { y, m, d, hh: p2(Math.floor(s / 3600)), mm: p2(Math.floor(s / 60) % 60), ss: p2(s % 60) };
}
const syslogStamp = (t) => { const p = partsOf(t); return `${MONTHS[p.m - 1]} ${String(p.d).padStart(2)} ${p.hh}:${p.mm}:${p.ss}`; };
const isoStamp = (t) => { const p = partsOf(t); return `${p.y}-${p2(p.m)}-${p2(p.d)} ${p.hh}:${p.mm}:${p.ss}`; };
const psStart = (t, now) => { const p = partsOf(t); return now - t < 86400 ? `${p.hh}:${p.mm}` : `${MONTHS[p.m - 1]}${p2(p.d)}`; };

// ---------------------------------------------------------------------------------------------
// Kinds: what picks one and what it puts on the machine
// ---------------------------------------------------------------------------------------------

const HOME_ALL = ['Desktop', 'Documents', 'Downloads', 'Music', 'Pictures', 'Public', 'Templates', 'Videos'];

/**
 * The kinds, in the order they are tried. `words` is matched against the row's own words (purpose, role, name,
 * host name, sprite, product names); `nameWords` against the name and label only; `not` words rule the kind out;
 * a `machineOnly` kind is never guessed for a `pc` row (a row's `machineKind` can still name it); `lead` reads only the first three words of the name and of the label. `systems` is which systems the kind's dressing is built for: a set `machineKind` with one of them decides the session's system (session-fs.js systemOf). `ports` against its scanned ports when no words match. `home` is the
 * folders an account's home may hold, `procs` extra system processes `[user, command]`, `groups` extra groups
 * the account is in, `disk` an extra mount, `settings` keys of T.confKind lines for a service's config, `files` extra paths.
 */
/** Kinds with no screen: no desktop folders in a home, and the mission's files are in `~/files`. */
export const SCREENLESS_KINDS = Object.freeze(['nas', 'door_controller']);

/** Retail Windows builds: 10 22H2, 11 22H2 and 11 23H2. */
const WIN_BUILDS = Object.freeze([19045, 22621, 22631]);

export const KINDS = Object.freeze([
    {
        id: 'printer', systems: ['linux'], words: /\bprint\w*|\b(mfp|copier|ipp)\b/i, ports: [631, 9100, 515],
        home: [], procs: [['lp', '/usr/sbin/queued --foreground']], settings: ['spool'],
        files: [{ path: ['var', 'spool'], dir: true }]
    },
    {
        id: 'camera', systems: ['linux'], words: /\b(camera|cameras|cam|cctv|nvr|dvr|webcam)\b/i, ports: [554, 8554],
        home: [], procs: [['root', '/usr/bin/streamd --config /etc/streamd.conf']], settings: ['stream_path']
    },
    {
        id: 'router', systems: ['linux'], words: /\b(router|gateway|firewall|switch|wifi|wi-fi|access point|ap)\b/i, ports: [53, 67, 1900],
        home: [], procs: [['root', '/usr/sbin/routed -s']], settings: ['interfaces'],
        files: [{ path: ['etc', 'sysctl.conf'], lines: () => T.sysctl }]
    },
    // An access reader controller: the box the door card readers report to (before database, whose words take
    // "records"). A payment card reader or network access control is not a door.
    {
        id: 'door_controller', systems: ['linux'], machineOnly: true, lead: true, ports: [],
        words: /\b(door|doors|entry|(?<!network )access|reader)[ -]?(controller|control|panel)s?\b|\b(door|access|badge) ?card readers?\b|\bbadge readers?\b|\bdoor-?ctl\w*|\bacs-?\d/i,
        // A web server or site about the doors is still a web server (door_controller comes before web_server)
        not: /\b(web|server|api|site|website|portal|online)\b/i,
        home: []
    },
    {
        id: 'database', systems: ['linux'], words: /\b(database|databases|records|ledger)\b|sql|\bdb\d*\b/i, ports: [1433, 1521, 3306, 5432, 6379, 27017],
        home: ['Documents'], disk: 'data', settings: ['data_dir'],
        files: [{ path: ['var', 'lib'], dir: true }]
    },
    // A shop till (before web_server, whose words take "shop")
    {
        id: 'till', systems: ['linux'], machineOnly: true, lead: true, ports: [],
        // "checkout" needs a lane, a till, self- or a number; a bare "pos" counts in the name or label only
        words: /\b(till|tills|epos|point of sale|cash register)\b|\btill-?\d|\bself[- ]?checkouts?\b|\bcheckouts?[- ]?(\d|lane\b|till\b)|\b(lane|till)[- ]checkout\b/i,
        nameWords: /\bpos\b|\bpos-?\d/i,
        not: /\b(web|server|api|site|website|portal|online)\b/i,
        home: []
    },
    {
        id: 'web_server', systems: ['linux'], words: /\b(web|www|site|website|portal|intranet|shop|blog|wiki)\b/i, ports: [80, 443, 8080, 8443],
        home: ['Documents'], groups: [], settings: ['document_root'],
        files: [{ path: ['var', 'www', 'html'], dir: true }]
    },
    // A network storage box (before file_server, whose words take "nas" and "storage")
    {
        id: 'nas', systems: ['linux'], machineOnly: true, lead: true, ports: [],
        words: /\b(nas|network storage|storage box)\b|\bnas-?\d/i,
        home: []
    },
    {
        id: 'file_server', systems: ['linux'], words: /\b(file|files|share|shares|storage|nas|samba|fileserver)\b|\bfs\d*\b/i, ports: [445, 139, 2049, 21],
        home: ['Documents'], disk: 'srv', settings: ['share_root'],
        files: [{ path: ['srv', 'share'], dir: true }]
    },
    {
        id: 'office_pc', systems: ['linux', 'windows'], words: /\b(desk|desktop|workstation|laptop|pc|office|reception|ws)\b|\bws-?\d|\blab-?\d|\bpc-?\d/i, ports: [],
        home: HOME_ALL, groups: ['cdrom', 'audio', 'video', 'plugdev', 'netdev'],
        procs: [['root', '/usr/sbin/NetworkManager --no-daemon'], ['root', '/usr/libexec/upowerd']],
        files: [{ path: ['tmp', '.X11-unix'], dir: true }, { path: ['tmp', '.ICE-unix'], dir: true }]
    },
    { id: 'unknown', systems: ['linux', 'windows'], words: null, ports: [], home: ['Documents'] }
]);

const kindById = (id) => KINDS.find(k => k.id === id) || KINDS[KINDS.length - 1];

/**
 * The row's own words, only those the page shows: name, label, type and host name (or, with `products`, the
 * scanned product names). Never a hidden field such as purpose or role, and never the session's person.
 */
function rowWords(row, products = false) {
    const list = products ? [] : [row?.name, row?.label, row?.type, row?.host];
    if (products) for (const s of scannedServices(row)) list.push(s.product, s.label);
    return list.map(v => cleanText(str(v, 80))).filter(Boolean).join(' ').replace(/[_]/g, ' ');
}

/** The kind the mission set on the row: its KINDS entry when `machineKind` names one, else null. `unknown` or anything else is not a set kind. */
export const setKindOf = (row) => KINDS.find(k => k.id === row?.machineKind && k.id !== 'unknown') ?? null;

/** The machine's kind id: the row's `machineKind` when it names a kind, else guessed from the row's own words, then `pc` rows as office PCs, then scanned product names, then scanned ports. */
export function kindFor(row) {
    // Set by the mission: anything that is not a kind is ignored, and the guess stands
    const set = setKindOf(row);
    if (set) return set.id;
    const words = rowWords(row);
    const named = rowWords({ name: row?.name, label: row?.label });
    const first = (v) => str(v, 80).replace(/_/g, ' ').trim().split(/\s+/).slice(0, 3).join(' ');
    const leadNamed = rowWords({ name: first(row?.name), label: first(row?.label) });
    const leadWords = rowWords({ name: first(row?.name), label: first(row?.label), type: row?.type, host: row?.host });
    // A pc row is never a kind that only dresses a machine (till, NAS, door controller)
    const open = (k) => !(k.machineOnly && (row?.kind === 'pc' || k.not?.test(words)));
    for (const k of KINDS) if (open(k) && (k.words?.test(k.lead ? leadWords : words) || k.nameWords?.test(k.lead ? leadNamed : named))) return k.id;
    // A pc row stays an office PC whatever a later scan finds on it
    if (row?.kind === 'pc') return 'office_pc';
    const products = rowWords(row, true);
    for (const k of KINDS) if (open(k) && k.words?.test(products) && !k.not?.test(products)) return k.id;
    const ports = scannedServices(row).map(s => Number(s.port));
    for (const k of KINDS) if (k.ports.some(p => ports.includes(p))) return k.id;
    return 'unknown';
}

// ---------------------------------------------------------------------------------------------
// Services: from the scanned row only
// ---------------------------------------------------------------------------------------------

function scannedServices(row) {
    if (row?.scanned !== true || !Array.isArray(row?.services)) return [];
    return row.services.filter(s => isObj(s) && Number.isInteger(Number(s.port)) && Number(s.port) > 0 && Number(s.port) < 65536).slice(0, 64);
}

const plainText = (v, n) => cleanText(str(v, 200)).replace(/\uFFFD/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const slugOf = (v) => plainText(v, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '');
const camelOf = (v) => plainText(v, 60).split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('').slice(0, 24);
/** A Windows folder name from row text: letters, digits, spaces, `.`, `-`, `_`; never only dots. */
const winFolder = (v) => { const s = plainText(v, 40).replace(/[^A-Za-z0-9 ._-]/g, '').trim(); return /^\.*$/.test(s) ? '' : s; };

const BUILTIN_WIN = Object.freeze({ 135: 'svchost.exe -k RPCSS -p', 139: 'System', 445: 'System', 3389: 'svchost.exe -k termsvcs -s TermService', 5985: 'svchost.exe -k NetworkService -p' });

/** The scanned services grouped by the program that answers them. */
function programsFor(row, system, R) {
    const byKey = new Map();
    for (const s of scannedServices(row)) {
        const port = Number(s.port);
        const cli = serviceCli(s);
        const name = plainText(cli.service || s.name, 20).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'svc';
        const product = plainText(s.product, 40);
        const version = plainText(s.version, 20);
        const proto = cli.protocol === 'udp' ? 'udp' : 'tcp';
        const ssh = system === 'linux' && (name === 'ssh' || (port === 22 && !product));
        let key;
        if (ssh) key = 'sshd';
        else if (system === 'windows' && !product && BUILTIN_WIN[port]) key = `builtin:${BUILTIN_WIN[port]}`;
        else key = slugOf(product) || `${name}d`;
        if (!byKey.has(key)) byKey.set(key, { key, ssh, builtin: key.startsWith('builtin:'), name, product, version, ports: [] });
        byKey.get(key).ports.push({ port, proto, name });
    }
    const list = [...byKey.values()];
    for (const p of list) {
        // The program's own settings come from its own product, service name and ports, never the machine's kind,
        // so a service scanned later adds no line to one already shown. A kind that only dresses the machine
        // (machineOnly: till, NAS, door controller) never sets them, so adding one leaves every program as it was.
        const words = `${p.product} ${p.name}`;
        const own = KINDS.find(k => !k.machineOnly && ((k.words && k.words.test(words)) || p.ports.some(x => k.ports.includes(x.port))));
        p.settings = own?.settings || [];
        const tail = /^(.*\S)\s+v?(\d+(?:\.\d+)+)$/.exec(p.product);
        if (tail && (!p.version || p.version === tail[2])) [, p.product, p.version] = tail;
        p.title = [p.product || p.name, p.version].filter(Boolean).join(' ');
        p.workers = R(`workers:${p.key}`).int(2, 8);
        if (system === 'windows') {
            p.folder = winFolder(p.product) || winFolder(p.name.toUpperCase());
            p.exe = p.builtin ? p.key.slice(8) : `${camelOf(p.product) || p.name}Svc.exe`;
            p.user = p.builtin ? 'SYSTEM' : 'LOCAL SERVICE';
        } else if (p.ssh) {
            p.daemon = 'sshd'; p.user = 'root'; p.config = ['etc', 'ssh', 'sshd_config']; p.log = ['var', 'log', 'auth.log'];
            p.command = '/usr/sbin/sshd -D';
        } else {
            p.daemon = p.key;
            p.user = p.ports.some(x => [80, 443, 8080, 8443].includes(x.port)) ? 'www-data'
                : p.ports.some(x => [631, 9100, 515].includes(x.port)) ? 'lp' : `_${p.key.slice(0, 15)}`;
            p.config = ['etc', p.daemon, `${p.daemon}.conf`];
            p.log = ['var', 'log', p.daemon, `${p.daemon}.log`];
            p.command = `/usr/sbin/${p.daemon} --config /etc/${p.daemon}/${p.daemon}.conf`;
        }
    }
    return list;
}

// ---------------------------------------------------------------------------------------------
// Tree building
// ---------------------------------------------------------------------------------------------

const dirNode = (name, owner = 'root', group = owner, mode = 'drwxr-xr-x', extra = {}) => ({ name, dir: true, children: [], owner, group, mode, ...extra });
const fileNode = (name, lines, owner = 'root', group = owner, mode = '-rw-r--r--', extra = {}) => ({ name, dir: false, lines, owner, group, mode, ...extra });

function treeBuilder(rootName, defaults) {
    const root = dirNode(rootName, ...defaults);
    const folder = (path) => {
        let node = root;
        for (const name of path) {
            let next = node.children.find(c => c.name === name);
            if (!next) { next = dirNode(name, ...defaults); node.children.push(next); }
            node = next;
        }
        return node;
    };
    const put = (path, node) => {
        const parent = folder(path.slice(0, -1));
        const at = parent.children.findIndex(c => c.name === node.name);
        if (at >= 0 && parent.children[at].dir && node.dir) Object.assign(parent.children[at], { ...node, children: parent.children[at].children });
        else if (at >= 0) parent.children[at] = node;
        else parent.children.push(node);
        return node;
    };
    const sortAll = (node) => {
        if (!node.dir) return;
        node.children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        node.children.forEach(sortAll);
    };
    return { root, folder, put, finish: () => { sortAll(root); return root; } };
}

const pad = (s, n) => (s.length >= n ? `${s} ` : s.padEnd(n));

// ---------------------------------------------------------------------------------------------
// Linux
// ---------------------------------------------------------------------------------------------

const SYSTEM_USERS = [
    ['root', 0, 0, 'root', '/root', '/bin/bash'], ['daemon', 1, 1, 'daemon', '/usr/sbin', '/usr/sbin/nologin'],
    ['bin', 2, 2, 'bin', '/bin', '/usr/sbin/nologin'], ['sys', 3, 3, 'sys', '/dev', '/usr/sbin/nologin'],
    ['man', 6, 12, 'man', '/var/cache/man', '/usr/sbin/nologin'], ['lp', 7, 7, 'lp', '/var/spool/lpd', '/usr/sbin/nologin'],
    ['www-data', 33, 33, 'www-data', '/var/www', '/usr/sbin/nologin'], ['_apt', 42, 65534, '', '/nonexistent', '/usr/sbin/nologin'],
    ['nobody', 65534, 65534, 'nobody', '/nonexistent', '/usr/sbin/nologin'],
    ['systemd-network', 998, 998, 'systemd Network Management', '/', '/usr/sbin/nologin'],
    ['systemd-timesync', 997, 997, 'systemd Time Synchronization', '/', '/usr/sbin/nologin'],
    ['messagebus', 100, 107, '', '/nonexistent', '/usr/sbin/nologin'], ['sshd', 101, 65534, '', '/run/sshd', '/usr/sbin/nologin']
];
const SYSTEM_GROUPS = [['root', 0], ['daemon', 1], ['bin', 2], ['sys', 3], ['adm', 4], ['tty', 5], ['lp', 7], ['www-data', 33],
    ['shadow', 42], ['disk', 6],
    ['cdrom', 24], ['sudo', 27], ['audio', 29], ['video', 44], ['plugdev', 46], ['staff', 50], ['users', 100], ['nogroup', 65534],
    ['systemd-journal', 999], ['systemd-network', 998], ['systemd-timesync', 997], ['netdev', 106], ['messagebus', 107]];

/** Programs an ordinary install has in /usr/bin; shell built-ins such as cd have no file. */
const USR_BIN = Object.freeze(['awk', 'basename', 'bash', 'cat', 'chmod', 'chown', 'cp', 'crontab', 'cut', 'date', 'df', 'dirname',
    'echo', 'egrep', 'env', 'false', 'fgrep', 'file', 'find', 'free', 'grep', 'groups', 'gzip', 'head', 'hostname', 'id', 'ifconfig', 'ip', 'last',
    'less', 'ln', 'ls', 'man', 'mkdir', 'more', 'mount', 'mv', 'netstat', 'nl', 'passwd', 'printenv', 'ps', 'pwd', 'rm', 'route', 'sed', 'sh', 'sort',
    'ss', 'ssh', 'su', 'sudo', 'systemctl', 'tac', 'tail', 'tar', 'touch', 'true', 'uname', 'uniq', 'uptime', 'w', 'wc', 'which', 'who', 'whoami']);
const DEVICES = Object.freeze([['null', 'crw-rw-rw-', 'root'], ['zero', 'crw-rw-rw-', 'root'], ['urandom', 'crw-rw-rw-', 'root'],
    ['tty', 'crw-rw-rw-', 'tty'], ['sda', 'brw-rw----', 'disk'], ['sda1', 'brw-rw----', 'disk']]);
const ROOT_DIRS = Object.freeze([['boot', 'grub'], ['dev', 'pts'], ['lib', 'modules'], ['lib', 'systemd'], ['run', 'lock'], ['run', 'user'],
    ['sbin'], ['srv'], ['sys', 'block'], ['sys', 'class'], ['sys', 'devices'], ['sys', 'kernel'], ['usr', 'bin'], ['usr', 'lib'],
    ['usr', 'local'], ['usr', 'sbin'], ['usr', 'share']]);

/**
 * When the system was installed: a seeded day between late 2023 and late 2025, never within a month of the boot,
 * so a reboot leaves it where it was. Every dated thing an install leaves behind reads this one.
 */
const installTime = (R, { bootDay, onDay }) => onDay(Math.min(19700 + R('install:day').int(0, 700), bootDay - 30), 'install').at(9, 15);

/** Gives every node not yet dated the age `ageFor` says for its path; undefined leaves it new. */
function dateTree(node, ageFor, path = []) {
    if (node.age === undefined) {
        const age = ageFor(path, node);
        if (age !== undefined) node.age = age;
    }
    if (node.dir) for (const c of node.children) dateTree(c, ageFor, [...path, c.name]);
}

/** The rest of the root folder: empty system folders, a few devices, and a file for each program and running command. */
function stubRoot(b, commands, R, kernel) {
    for (const path of ROOT_DIRS) b.folder(path);
    b.folder(['bin']);
    const program = (path) => {
        const name = path[path.length - 1];
        b.put(path, fileNode(name, [T.binary], 'root', 'root', '-rwxr-xr-x', { binary: true, bytes: 8 * R(`bin:${name}`).int(4000, 170000) }));
    };
    for (const name of USR_BIN) { program(['usr', 'bin', name]); }
    for (const command of commands) {
        const path = command.split(' ')[0];
        if (path.startsWith('/')) program(path.slice(1).split('/'));
    }
    for (const [name, mode, group] of DEVICES) b.put(['dev', name], fileNode(name, [], 'root', group, mode, { bytes: 0 }));
    for (const [name, lo, hi] of [['vmlinuz', 900000, 1100000], ['initrd.img', 3800000, 5200000]]) {
        const full = `${name}-${kernel}`;
        b.put(['boot', full], fileNode(full, [T.binary], 'root', 'root', '-rw-r--r--', { binary: true, bytes: 8 * R(`boot:${name}`).int(lo, hi) }));
    }
}

/**
 * The service accounts a machine adds, each uid from a stream of its own name, so scanning another service
 * never renumbers one. Clashes step to the next free uid, taken in name order.
 */
function extraAccounts(programs, R) {
    const mine = programs.filter(p => !p.ssh && p.user.startsWith('_'));
    const uids = new Map();
    const taken = new Set();
    for (const user of [...new Set(mine.map(p => p.user))].sort()) {
        let uid = R(`uid:${user}`).int(110, 990);
        while (taken.has(uid)) uid = uid >= 990 ? 110 : uid + 1;
        taken.add(uid);
        uids.set(user, uid);
    }
    return mine.filter((p, i) => mine.findIndex(q => q.user === p.user) === i)
        .map(p => [p.user, uids.get(p.user), uids.get(p.user), '', `/var/lib/${p.daemon}`, '/usr/sbin/nologin']);
}

/** The session's own port: the one both ends agree on when it came through another machine, else the drawn one. */
const linkEnd = (f, drawn) => (Number.isInteger(f.fromPort) && f.fromPort > 0 && f.fromPort < 65536 ? f.fromPort : drawn);

/** The program a sign-in going out runs, by the port it goes to (remote desktop, else ssh) and this machine's system. */
function signinClient(t, windows) {
    const { address, port } = t.peer;
    if (port === 3389) return windows ? { program: 'mstsc.exe', command: `mstsc.exe /v:${address}` } : { program: 'xfreerdp', command: `xfreerdp /v:${address}` };
    return windows ? { program: 'ssh.exe', command: `ssh.exe ${address}` } : { program: 'ssh', command: `ssh ${address}` };
}

/** The first number from `pid` up, in steps of `step`, that no listed process has. */
function freePid(procs, pid, step) {
    while (procs.some(p => p.pid === pid)) pid += step;
    return pid;
}

/**
 * This machine's end of each session that came through it (session-fs.js linkFacts): an attack's on the session's
 * shell, a sign-in's on the client program `client(t)` starts for it.
 */
function throughSockets(sockets, f, shell, program, client) {
    for (const t of (Array.isArray(f.through) ? f.through : [])) {
        const owner = t.signin ? client(t) : { pid: shell.pid, program };
        sockets.push({ proto: 'tcp', address: t.address, port: t.port, state: 'ESTABLISHED', pid: owner.pid, program: owner.program, peer: { address: t.peer.address, port: t.peer.port } });
    }
}

// ---------------------------------------------------------------------------------------------
// Kinds with their own dressing: till, NAS, door controller
// ---------------------------------------------------------------------------------------------

/** Day of the week for a day number (days since 1970): 0 Sunday to 6 Saturday. 1 Jan 1970 was a Thursday. */
const weekday = (abs) => (((abs % 7) + 7) + 4) % 7;
const dateOf = (abs) => { const { y, m, d } = civil(abs); return `${y}-${p2(m)}-${p2(d)}`; };
const clockOf2 = (t) => { const p = partsOf(t); return `${p.hh}:${p.mm}`; };
const money = (pence) => `${Math.floor(pence / 100)}.${p2(pence % 100)}`;

/** Easter Sunday of a year as a day number (the usual Gregorian computus). */
function easterDay(y) {
    const a = y % 19;
    const b = Math.floor(y / 100);
    const c = y % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return daysFrom(y, Math.floor(n / 31), (n % 31) + 1);
}

/**
 * The England and Wales bank holidays of a year, as day numbers (days since 1970), substitute days included. One-off
 * holidays (a jubilee, a coronation) are not worked out.
 */
export function bankHolidays(y) {
    const firstMonday = (m) => { const d = daysFrom(y, m, 1); return d + ((8 - weekday(d)) % 7); };
    const lastMonday = (m) => { const d = daysFrom(y, m + 1, 1) - 1; return d - ((weekday(d) + 6) % 7); };
    const weekend = (d) => weekday(d) === 0 || weekday(d) === 6;
    const easter = easterDay(y);
    let newYear = daysFrom(y, 1, 1);
    while (weekend(newYear)) newYear++;
    // Christmas Day and Boxing Day: each takes the next working day the other has not
    const christmas = [];
    for (const day of [25, 26]) {
        let d = daysFrom(y, 12, day);
        while (weekend(d) || christmas.includes(d)) d++;
        christmas.push(d);
    }
    return [newYear, easter - 2, easter + 1, firstMonday(5), lastMonday(5), lastMonday(8), ...christmas];
}

/** Whether a day number is an England and Wales bank holiday. */
export const isBankHoliday = (abs) => bankHolidays(civil(abs).y).includes(abs);

/** 25 December: large shops in England and Wales may not open. */
const isChristmasDay = (abs) => { const { m, d } = civil(abs); return m === 12 && d === 25; };

/**
 * The days a kind's own logs cover: up to `n` days back to today, never the boot day or before it (the boot's own
 * lines cover that), oldest first, each with its own stream.
 */
function logDays(clock, n, salt) {
    const out = [];
    for (let d = Math.min(clock.upDays, n) - 1; d >= 0; d--) out.push({ abs: clock.nowDay - d, ...clock.ago(d, salt) });
    return out;
}

/** A line of a kind's own log: dated when there is a clock, and only once its time has come. */
function kindLines(isoOf, now) {
    const out = [];
    const add = (t, prog, msg) => { if (now === null || t <= now - 60) out.push({ t, text: fill(T.kindLog, { stamp: isoOf(t), prog, msg }) }); };
    const lines = () => out.sort((a, b) => a.t - b.t).map(l => l.text).slice(-56);
    return { add, lines };
}

/** The day receipt numbers are counted from, and how far either side of it they are counted. */
const RECEIPT_DAY0 = daysFrom(2025, 1, 1);
const RECEIPT_SPAN = 3650;

/** The number a till's name, else its hostname, ends in (`Front till 2`, `till-02`), as its lane; null for none from 1 to 99. */
const laneOf = (names) => {
    for (const v of names) {
        const n = Number(/(?:^|\D)(\d{1,2})\s*$/.exec(str(v))?.[1]);
        if (n >= 1) return n;
    }
    return null;
};

/**
 * What a dressed kind takes from the scan: the programs whose product is the kind's own (`folder`, or a longer
 * name starting with it, as `programs` names them: tallowgate, tallowgate-pos). The kind then shows that product
 * text and version in place of its made-up ones, and linuxMachine gives those programs nothing generic: their
 * ports belong to the kind's own `main` process. With no match, or no version in the scan, the made-up one stands;
 * the caller draws it first either way.
 */
function ownProduct(programs, { folder, main, config, log, port }, madeProduct, madeVersion) {
    const mine = programs.filter(p => !p.ssh && !p.builtin && `${slugOf(p.product)}-`.startsWith(`${folder}-`));
    // The one on the kind's own port (`port`), else the shortest name; another's version only if it has none
    const own = (p) => (p.ports.some(x => x.port === port) ? 0 : 1);
    mine.sort((a, b) => own(a) - own(b) || a.product.length - b.product.length);
    const shown = mine[0];
    return {
        product: shown ? shown.product.replace(/[:,\\]/g, ' ').trim() : madeProduct,
        version: mine.find(p => p.version)?.version || madeVersion,
        scan: { programs: mine, main, config, log }
    };
}

/**
 * A shop till running Tallowgate POS: the lane program, the program that drives its printer, scanner and customer
 * display, the touch screen, the price list and the day's receipts. Receipts, the end-of-day totals and the price
 * list count agree with each other; a Sunday or bank holiday opens 10:00 to 16:00, other days 08:30 to 17:00, and
 * 25 December not at all.
 */
function tillDress({ f, name, R, now, clock, programs }) {
    const r = R('kind:till');
    const { product, version, scan } = ownProduct(programs, { folder: 'tallowgate', main: 'posd',
        config: ['etc', 'tallowgate', 'lane.conf'], log: ['var', 'log', 'tallowgate', 'posd.log'] },
    'Tallowgate POS', `4.${r.int(2, 6)}.${r.int(0, 9)}`);
    const drawn = r.int(1, 4);
    const lane = laneOf([name, f.host]) ?? drawn;
    const float = r.pick([100, 150, 200]);
    const interval = r.pick([300, 600, 900]);
    let code = 1000;
    const items = T.till.items.filter(() => r.chance(0.85)).map(([item, price, vat]) => {
        code += r.int(1, 4);
        return { code, item, price, vat, pence: Math.round(Number(price) * 100) };
    });
    const short = (abs) => weekday(abs) === 0 || isBankHoliday(abs);
    const hoursOf = (abs) => (short(abs) ? [10 * 3600, 16 * 3600] : [8 * 3600 + 1800, 17 * 3600]);
    // A day's trading is on the till only when it has been up since before that day's opening
    const wasUp = (abs) => clock.boot < abs * 86400 + hoursOf(abs)[0];
    // How many sales a day has, the first draw of that day's own stream
    const countOf = (abs, rd = R(`till:sales:${abs}`)) => (isChristmasDay(abs) ? 0 : short(abs) ? rd.int(14, 24) : rd.int(28, 50));
    // A day's first receipt number: every sale since RECEIPT_DAY0 counted, so it reads the same whichever day it is seen
    const firstReceipt = (abs) => {
        let number = 200000 + R('till:receipt').int(0, 900);
        const end = Math.max(RECEIPT_DAY0 - RECEIPT_SPAN, Math.min(abs, RECEIPT_DAY0 + 10 * RECEIPT_SPAN));
        for (let d = RECEIPT_DAY0; d < end; d++) number += countOf(d);
        for (let d = end; d < RECEIPT_DAY0; d++) number -= countOf(d);
        return number;
    };
    // One day's sales, from that day's own stream: the same list for the receipts file and the log
    const salesOf = (abs) => {
        const [open, close] = hoursOf(abs);
        const rd = R(`till:sales:${abs}`);
        const n = countOf(abs, rd);
        const times = Array.from({ length: n }, () => abs * 86400 + rd.int(open + 120, close - 60)).sort((a, b) => a - b);
        return times.map(t => {
            const count = rd.pick([1, 1, 1, 2, 2, 3, 4]);
            let pence = 0;
            for (let i = 0; i < count; i++) pence += rd.pick(items).pence;
            return { t, count, pence, tender: rd.pick(T.till.tender) };
        });
    };
    const done = (list) => list.filter(s => now === null || s.t <= now - 60);
    const prog = '/opt/tallowgate/bin';
    const cron = [['10 8 * * *', 'pos', `${prog}/posctl prices`], ['50 17 * * *', 'pos', `${prog}/posctl end-of-day`]];
    return {
        scan,
        users: [['pos', 105, 105, product, '/var/lib/tallowgate', '/usr/sbin/nologin']],
        groups: [['dialout', 20, ['pos']], ['pos', 105, []]],
        member: ['pos'],
        procs: [['root', '/usr/lib/xorg/Xorg :0 -nolisten tcp vt7'], ['pos', `${prog}/posd --lane ${lane}`], ['pos', `${prog}/periphd`],
            ['pos', `${prog}/posui --display :0`]],
        devices: [['ttyS0', 'crw-rw----', 'dialout'], ['ttyS1', 'crw-rw----', 'dialout'], ['ttyACM0', 'crw-rw----', 'dialout']],
        packages: [['tallowgate', version], ['xserver-xorg-core', `2:21.1.${r.int(4, 11)}-1`]],
        units: T.till.units.map(u => fill(u, { product })),
        commands: cron.map(c => c[2]),
        put(b, { isoOf, ageOf }) {
            const fillT = (t, v) => fill(t, { product, version, lane, float, interval, ...v });
            b.put(['etc', 'tallowgate', 'lane.conf'], fileNode('lane.conf', T.till.lane.map(t => fillT(t))));
            b.put(['etc', 'tallowgate', 'float.cfg'], fileNode('float.cfg', T.till.float.map(t => fillT(t))));
            b.put(['etc', 'cron.d', 'tallowgate'], fileNode('tallowgate', [...T.cronD.map(t => fill(t, { name: 'tallowgate', product })),
                ...cron.map(([when, user, command]) => fill(T.cronJob, { when, user, command }))]));
            b.put(['opt', 'tallowgate'], dirNode('tallowgate'));
            b.put(['opt', 'tallowgate', 'VERSION'], fileNode('VERSION', [fill(T.version, { product, version })]));
            b.put(['tmp', '.X11-unix'], dirNode('.X11-unix', 'root', 'root', 'drwxrwxrwt'));
            b.put(['var', 'lib', 'tallowgate'], dirNode('tallowgate', 'pos', 'pos', 'drwxr-x---'));
            // Receipts: yesterday's and today's so far, numbered on from one day to the next
            b.put(['var', 'spool', 'tallowgate'], dirNode('tallowgate', 'pos', 'pos', 'drwxr-x---'));
            if (now !== null) {
                const yesterday = clock.nowDay - 1;
                for (const abs of [yesterday, clock.nowDay]) {
                    let receipt = firstReceipt(abs);
                    const sales = wasUp(abs) ? done(salesOf(abs)) : [];
                    if (!sales.length) continue;
                    const name = `receipts-${dateOf(abs)}.log`;
                    b.put(['var', 'spool', 'tallowgate', name], fileNode(name, [fill(T.till.receiptsHead, { lane, date: dateOf(abs) }),
                        ...sales.map(x => fill(T.till.sale, { time: clockOf2(x.t), receipt: receipt++, items: x.count, total: money(x.pence), tender: x.tender }))],
                    'pos', 'pos', '-rw-r-----', { age: ageOf(sales[sales.length - 1].t) }));
                }
            }
            // Logs: the start at boot, then each day's prices, shift, sync and totals; the receipt roll now and then
            const posd = kindLines(isoOf, now);
            const periphd = kindLines(isoOf, now);
            const boot = clock.boot + 5;
            posd.add(boot, 'posd', fillT(T.till.posd[0]));
            posd.add(boot + 1, 'posd', fillT(T.till.posd[1], { n: items.length }));
            for (const i of [0, 1, 2]) periphd.add(boot + 1, 'periphd', T.till.periphd[i]);
            let updated = null;
            for (let d = 4; d >= 0; d--) {
                const day = { abs: clock.nowDay - d, ...clock.ago(d, 'till:log') };
                if (!wasUp(day.abs)) continue;
                const sales = salesOf(day.abs);
                const prices = day.abs * 86400 + 8 * 3600 + 600 + day.r.int(1, 40);
                if (prices > boot) {
                    posd.add(prices, 'posd', fillT(T.till.posd[4], { n: items.length }));
                    if (now !== null && prices <= now - 60) updated = prices;
                }
                if (!sales.length) continue;
                posd.add(Math.max(boot + 60, sales[0].t - day.r.int(300, 1200)), 'posd', fillT(T.till.posd[2]));
                const close = day.abs * 86400 + 17 * 3600 + 3000 + day.r.int(1, 30);
                posd.add(close, 'posd', fillT(T.till.posd[3], { n: sales.length }));
                posd.add(close + day.r.int(2, 9), 'posd', fillT(T.till.posd[5], { n: sales.length }));
                if (day.r.chance(0.35)) {
                    const low = day.at(11, 15);
                    periphd.add(low, 'periphd', T.till.periphd[3]);
                    periphd.add(low + day.r.int(60, 400), 'periphd', T.till.periphd[4]);
                }
            }
            // The price list last changed when the log says it was updated
            b.put(['var', 'lib', 'tallowgate', 'plu.csv'], fileNode('plu.csv', [T.till.pluHead,
                ...items.map(i => fill(T.till.plu, { code: i.code, item: i.item, price: i.price, vat: i.vat }))], 'pos', 'pos', '-rw-r--r--', updated === null ? {} : { age: ageOf(updated) }));
            b.put(['var', 'log', 'tallowgate'], dirNode('tallowgate', 'pos', 'adm', 'drwxr-xr-x'));
            b.put(['var', 'log', 'tallowgate', 'posd.log'], fileNode('posd.log', posd.lines(), 'pos', 'adm'));
            b.put(['var', 'log', 'tallowgate', 'periphd.log'], fileNode('periphd.log', periphd.lines(), 'pos', 'adm'));
        }
    };
}

/**
 * A network storage box running Cobblestack: two disks mirrored as md0 and mounted at /srv/share, the shared
 * folders on it, the volume manager, the disk health watcher, mdadm's monitor and smartd. The volume manager's
 * space check matches df; it scrubs md0 only on the first Monday of the month at 09:30, and /proc/mdstat shows the
 * check while one runs. The disks' power-on hours count up from the install, 24 a day. No cron job: the volume
 * manager keeps its own times.
 */
function nasDress({ R, now, clock, f, programs }) {
    const r = R('kind:nas');
    const { product, version, scan } = ownProduct(programs, { folder: 'cobblestack', port: 445, main: 'volmgrd',
        config: ['etc', 'cobblestack', 'volumes.conf'], log: ['var', 'log', 'cobblestack', 'volmgrd.log'] },
    'Cobblestack', `2.${r.int(1, 8)}.${r.int(0, 12)}`);
    const blocks = r.pick([976630464, 1953381376, 3906886464]);
    const size = Math.floor(blocks * 0.9843);
    const mount = mountOf('/dev/md0', 'ext4', size, Math.floor(size * (r.int(18, 66) / 100)), '/srv/share');
    const shares = T.nas.shares.filter(([name]) => name === 'office' || name === 'archive' || r.chance(0.7));
    const prog = '/opt/cobblestack/bin';
    const conf = '/etc/cobblestack/volumes.conf';
    const installedAt = installTime(R, clock);
    const disks = ['sdb', 'sdc'].map(d => ({ d, before: r.int(20, 300), temp: r.int(31, 38) }));
    const hours = (disk, t) => disk.before + Math.max(0, Math.floor((t - installedAt) / 3600));
    // A scrub: only on the first Monday of a month, from 09:30, as long as the disks take at that day's speed
    const scrubOf = (abs) => {
        if (weekday(abs) !== 1 || civil(abs).d > 7) return null;
        const speed = R(`nas:scrub:${abs}`).int(150000, 200000);
        const start = abs * 86400 + 9 * 3600 + 1800 + R(`nas:scrub:${abs}`).int(0, 20);
        return { start, speed, end: start + Math.ceil(blocks / speed) };
    };
    return {
        scan,
        users: [['nasd', 104, 104, product, '/var/lib/cobblestack', '/usr/sbin/nologin']],
        groups: [['disk', 6, ['nasd']], ['users', 100, []], ['nasd', 104, []]],
        member: ['users'],
        procs: [['root', `${prog}/volmgrd --config ${conf}`], ['nasd', `${prog}/diskwatch --config ${conf}`],
            ['root', '/sbin/mdadm --monitor --scan'], ['root', '/usr/sbin/smartd -n']],
        devices: [['sdb', 'brw-rw----', 'disk'], ['sdb1', 'brw-rw----', 'disk'], ['sdc', 'brw-rw----', 'disk'], ['sdc1', 'brw-rw----', 'disk'],
            ['md0', 'brw-rw----', 'disk']],
        disk: { mount },
        packages: [['cobblestack', version], ['mdadm', `4.2-${r.int(4, 6)}`], ['smartmontools', `7.${r.int(3, 4)}-1`]],
        units: T.nas.units.map(u => fill(u, { product })),
        commands: [],
        put(b, { isoOf, mountOf: mounted }) {
            const fillT = (t, v) => fill(t, { product, version, ...v });
            b.put(['etc', 'cobblestack', 'volumes.conf'], fileNode('volumes.conf', T.nas.volumes.map(t => fillT(t))));
            b.put(['etc', 'cobblestack', 'shares.conf'], fileNode('shares.conf', [...T.nas.sharesHead.map(t => fillT(t)),
                ...shares.flatMap(([name, comment]) => T.nas.share.map(t => fill(t, { name, comment, ro: name === 'archive' ? 'yes' : 'no' })))]));
            b.put(['etc', 'mdadm', 'mdadm.conf'], fileNode('mdadm.conf', T.nas.mdadm.map(t => fill(t, { host: f.host }))));
            b.put(['etc', 'smartd.conf'], fileNode('smartd.conf', T.nas.smartd));
            b.put(['opt', 'cobblestack'], dirNode('cobblestack'));
            b.put(['opt', 'cobblestack', 'VERSION'], fileNode('VERSION', [fill(T.version, { product, version })]));
            b.put(['var', 'lib', 'cobblestack'], dirNode('cobblestack', 'nasd', 'nasd', 'drwxr-x---'));
            // The shares: each open to the users group; the archive read only, with no README of its own
            b.put(['srv', 'share'], dirNode('share', 'root', 'users', 'drwxr-xr-x'));
            for (const [name, , topic] of shares) {
                b.put(['srv', 'share', name], dirNode(name, 'root', 'users', name === 'archive' ? 'drwxr-sr-x' : 'drwxrwsr-x'));
                if (name !== 'archive') b.put(['srv', 'share', name, 'README.txt'], fileNode('README.txt', T.readme.map(t => fill(t, { topic })), 'root', 'users'));
            }
            // /proc/mdstat: in sync, the bitmap's pages from the array's size; a check shown, above the bitmap, while a scrub runs
            const scrub = now === null ? null : scrubOf(clock.nowDay);
            const running = scrub && now >= scrub.start && now < scrub.end ? scrub : null;
            const total = Math.ceil(blocks / 65536 / 2048);
            const used = running ? r.int(1, 3) : 0;
            const mdstat = T.nas.mdstat.map(t => fill(t, { blocks, pages: used, total, kb: used * 4 }));
            if (running) {
                const done = Math.min(blocks - 1, Math.floor((now - running.start) * running.speed));
                const pct = Math.floor((done / blocks) * 1000) / 10;
                const k = Math.min(19, Math.floor(pct / 5));
                mdstat.splice(3, 0, fill(T.nas.mdCheck, { bar: `${'='.repeat(k)}>${'.'.repeat(19 - k)}`, pct: pct.toFixed(1).padStart(4),
                    done, blocks, min: ((blocks - done) / running.speed / 60).toFixed(1), speed: running.speed }));
            }
            b.put(['proc', 'mdstat'], fileNode('mdstat', mdstat, 'root', 'root', '-r--r--r--', { bytes: 0 }));
            // Logs: the start at boot; then each day's disk report, space check and, on a first Monday, the scrub
            const percent = (mounted('/srv/share') || mount).percent;
            const volmgr = kindLines(isoOf, now);
            const watch = kindLines(isoOf, now);
            const boot = clock.boot + 5;
            for (const [i, v] of [[0, {}], [1, {}], [2, {}], [3, { n: shares.length }], [4, { n: percent }]]) volmgr.add(boot + Math.min(i, 2), 'volmgrd', fillT(T.nas.volmgr[i], v));
            // The volume manager's log runs from the boot; the disk watcher's is rotated each week, so it holds seven days
            for (const day of logDays(clock, 28, 'nas:log')) {
                const report = day.abs * 86400 + 8 * 3600 + day.r.int(300, 3000);
                if (day.abs > clock.nowDay - 7) {
                    for (const disk of disks) {
                        watch.add(report, 'diskwatch', fill(T.nas.diskwatch[0], { disk: disk.d, t: disk.temp + day.r.int(-2, 3), h: hours(disk, report) }));
                    }
                    watch.add(report + 1, 'diskwatch', T.nas.diskwatch[1]);
                }
                volmgr.add(day.abs * 86400 + 9 * 3600 + day.r.int(0, 600), 'volmgrd', fillT(T.nas.volmgr[4], { n: percent }));
                const s = scrubOf(day.abs);
                if (s) { volmgr.add(s.start, 'volmgrd', T.nas.volmgr[5]); volmgr.add(s.end, 'volmgrd', T.nas.volmgr[6]); }
            }
            b.put(['var', 'log', 'cobblestack'], dirNode('cobblestack', 'root', 'adm', 'drwxr-xr-x'));
            b.put(['var', 'log', 'cobblestack', 'volmgrd.log'], fileNode('volmgrd.log', volmgr.lines(), 'root', 'adm'));
            b.put(['var', 'log', 'cobblestack', 'diskwatch.log'], fileNode('diskwatch.log', watch.lines(), 'nasd', 'adm'));
        }
    };
}

/** The holidays of a year with their names, as holidays.conf lists them: `[day number, name]`, in date order. */
function namedHolidays(y) {
    const [newYear, goodFriday, easterMonday, earlyMay, spring, summer, ...christmas] = bankHolidays(y);
    const sub = (name) => fill(T.door.holidayNames[8], { name });
    const [xmas, boxing] = T.door.holidayNames.slice(6, 8);
    // A day on its own date keeps its name; a substitute day takes the name left over, Christmas Day's first
    // (Christmas on a Sunday: 26 December is Boxing Day and the 27th Christmas Day's substitute)
    const dayOf = (abs) => civil(abs).d;
    const real = { 25: xmas, 26: boxing };
    const left = [xmas, boxing].filter(n => !christmas.some(c => real[dayOf(c)] === n));
    const xmasNames = christmas.map(c => [c, real[dayOf(c)] || sub(left.shift())]);
    const [ny, gf, em, em2, sp, su] = T.door.holidayNames;
    return [[newYear, dayOf(newYear) === 1 ? ny : sub(ny)], [goodFriday, gf], [easterMonday, em], [earlyMay, em2], [spring, sp], [summer, su], ...xmasNames]
        .sort((a, b) => a[0] - b[0]);
}

/**
 * An access reader controller running Doorward: the panel program, the reader bus on a serial line and the program
 * that drives the strike relays and reads the door inputs through GPIO. Door 1 stays unlocked in office hours
 * (Mon to Fri 08:30 to 17:30, not on a bank holiday); before that it opens by card. The other doors open by card
 * or exit button all day. The card list is readable by the service account only: no card numbers, names, codes or
 * room names anywhere, and the panel id is a letter. No cron job, no sudo rule: the panel keeps its own times.
 */
function doorDress({ R, now, clock, programs }) {
    const r = R('kind:door');
    const { product, version, scan } = ownProduct(programs, { folder: 'doorward', main: 'doorwardd',
        config: ['etc', 'doorward', 'doorward.conf'], log: ['var', 'log', 'doorward', 'doorwardd.log'] },
    'Doorward', `3.${r.int(0, 9)}.${r.int(0, 12)}`);
    const panel = `panel-${r.pick(['a', 'b', 'c'])}`;
    const doors = r.int(2, 4);
    const cards = r.int(18, 90);
    // The card list last changed some days before the boot, so the panel loaded it as it is (the install is earlier still)
    const enrolled = r.int(1, 25);
    const prog = '/opt/doorward/bin';
    const conf = '/etc/doorward/doorward.conf';
    const officeDay = (abs) => weekday(abs) >= 1 && weekday(abs) <= 5 && !isBankHoliday(abs);
    const start = clock.boot + 5;
    return {
        scan,
        users: [['doorward', 108, 108, product, '/var/lib/doorward', '/usr/sbin/nologin']],
        groups: [['dialout', 20, ['doorward']], ['gpio', 109, ['doorward']], ['doorward', 108, []]],
        member: [],
        procs: [['doorward', `${prog}/doorwardd --config ${conf}`], ['doorward', `${prog}/readerbus --port /dev/ttyS1`],
            ['doorward', `${prog}/doorio --chip /dev/gpiochip0`]],
        devices: [['ttyS1', 'crw-rw----', 'dialout'], ['gpiochip0', 'crw-rw----', 'gpio']],
        packages: [['doorward', version]],
        units: T.door.units.map(u => fill(u, { product })),
        commands: [],
        put(b, { isoOf, ageOf, account }) {
            const fillT = (t, v) => fill(t, { product, version, panel, doors, ...v });
            b.put(['etc', 'doorward', 'doorward.conf'], fileNode('doorward.conf', T.door.conf.map(t => fillT(t))));
            b.put(['etc', 'doorward', 'doors.conf'], fileNode('doors.conf', [...T.door.doorsHead, ...Array.from({ length: doors }, (_, i) => i + 1)
                .flatMap(n => T.door.door.map(t => fill(t, { n, name: T.door.names[n - 1], contact: 2 * n - 1, button: 2 * n })))]));
            b.put(['etc', 'doorward', 'schedules.conf'], fileNode('schedules.conf', T.door.schedules));
            // This year's and next year's bank holidays; with no clock, no year to list
            const years = now === null ? [] : [civil(clock.nowDay).y, civil(clock.nowDay).y + 1];
            b.put(['etc', 'doorward', 'holidays.conf'], fileNode('holidays.conf', [...T.door.holidaysHead,
                ...years.flatMap(y => namedHolidays(y)).map(([abs, name]) => { const { y, m, d } = civil(abs); return fill(T.door.holiday, { year: y, month: p2(m), day: p2(d), name }); })]));
            b.put(['opt', 'doorward'], dirNode('doorward'));
            b.put(['opt', 'doorward', 'VERSION'], fileNode('VERSION', [fill(T.version, { product, version })]));
            // The card list: the service account's alone (a session account of that name owns it), nothing of it shown here
            const own = account === 'doorward' ? {} : { deny: 'admin' };
            b.put(['var', 'lib', 'doorward'], dirNode('doorward', 'doorward', 'doorward', 'drwx------', own));
            b.put(['var', 'lib', 'doorward', 'cards.db'], fileNode('cards.db', [], 'doorward', 'doorward', '-rw-------',
                { ...own, bytes: 8192 + 64 * cards, age: ageOf(clock.boot - 86400 * enrolled) }));
            // Logs, rotated each week: the start at boot if it falls in the week; each office day door 1's hours, the
            // daily clock check; in the events log, cards and exit buttons, as many whole days as the file holds
            const daemon = kindLines(isoOf, now);
            const events = kindLines(isoOf, now);
            const inWeek = (t) => now === null || t >= (clock.nowDay - 6) * 86400;
            if (inWeek(start)) {
                daemon.add(start, 'doorwardd', fillT(T.door.daemon[0]));
                daemon.add(start + 1, 'doorwardd', fillT(T.door.daemon[1]));
                for (let n = 1; n <= doors; n++) daemon.add(start + 2, 'doorwardd', fill(T.door.daemon[2], { n }));
                daemon.add(start + 2, 'doorwardd', fill(T.door.daemon[3], { n: cards }));
            }
            const after = (t) => t > start + 2 && (now === null || t <= now - 60);
            const at = (abs, h, m, s = 0) => abs * 86400 + h * 3600 + m * 60 + s;
            let room = 56;
            for (let d = 0; d <= Math.min(clock.upDays, 6); d++) {
                const abs = clock.nowDay - d;
                const { r: dr } = clock.ago(d, 'door:log');
                const check = at(abs, 12, 0) + dr.int(0, 59);
                if (after(check)) daemon.add(check, 'doorwardd', T.door.daemon[6]);
                if (!officeDay(abs)) continue;
                // Door 1: unlocked at 08:30, or when the panel starts if that is later in office hours
                const open = Math.max(at(abs, 8, 30), start + 3);
                if (open < at(abs, 17, 30)) daemon.add(open, 'doorwardd', T.door.daemon[4]);
                if (after(at(abs, 17, 30))) daemon.add(at(abs, 17, 30), 'doorwardd', T.door.daemon[5]);
                const day = [];
                // One event a door a minute at most, as a door takes a while to close behind each person
                const ev = (t, text) => {
                    const ok = after(t) && !day.some(([u, x]) => Math.abs(u - t) < 90 && x.slice(0, 7) === text.slice(0, 7));
                    if (ok) day.push([t, text]);
                    return ok;
                };
                for (let i = dr.int(2, 5); i > 0; i--) ev(at(abs, 8, 0) + dr.int(0, 29 * 60 + 59), fill(T.door.event[0], { n: 1 }));
                // The other doors: cards and exit buttons all working day, now and then one held open
                for (let n = 2; n <= doors; n++) {
                    for (let i = dr.int(2, 5); i > 0; i--) ev(at(abs, 8, 0) + dr.int(0, 9 * 3600 + 29 * 60), fill(T.door.event[0], { n }));
                    for (let i = dr.int(0, 2); i > 0; i--) ev(at(abs, 8, 0) + dr.int(0, 9 * 3600 + 29 * 60), fill(T.door.event[1], { n }));
                    if (dr.chance(0.3)) {
                        const t = at(abs, 9, 0) + dr.int(0, 8 * 3600);
                        const s = dr.int(31, 75);
                        if (ev(t, fill(T.door.event[1], { n })) && after(t + s)) day.push([t + s, fill(T.door.event[2], { n, s })]);
                    }
                }
                // Newest day first: an older day goes in only if the whole of it fits
                if (day.length > room) room = 0;
                if (!room) continue;
                room -= day.length;
                for (const [t, text] of day) events.add(t, panel, text);
            }
            b.put(['var', 'log', 'doorward'], dirNode('doorward', 'doorward', 'adm', 'drwxr-xr-x'));
            b.put(['var', 'log', 'doorward', 'doorwardd.log'], fileNode('doorwardd.log', daemon.lines(), 'doorward', 'adm'));
            b.put(['var', 'log', 'doorward', 'events.log'], fileNode('events.log', events.lines(), 'doorward', 'adm'));
        }
    };
}

/** Each dressed kind's dressing, by kind id. Every other kind has none and reads exactly as it did. */
const KIND_DRESS = Object.freeze({ till: tillDress, nas: nasDress, door_controller: doorDress });

/**
 * STEP-UP FINDINGS: the one place a later piece adds a line to `crontab -l` (facts.cron, the session account's own
 * crontab) or to `sudo -l` (facts.sudo, the rules for the session account). Today no kind has one, so every
 * non-root session shows no crontab and no sudo rule, as the tests require.
 *
 * To add one (H7a, once the finding is confirmed): return it here for its kind, and write the matching file line
 * too, so the tools and the files agree: a crontab line in /var/spool/cron/crontabs/<account>, or a sudo rule in
 * /etc/sudoers.d/<package> (put there from the kind's dressing). A kind's package jobs in /etc/cron.d/<package>
 * (the till's posctl jobs) run as its service account, never root and never the session's account, so none of
 * them reads as a way up.
 */
// eslint-disable-next-line no-unused-vars
function stepUp(ctx, dress) {
    return { cron: [], sudo: null };
}

function linuxMachine(ctx) {
    const { f, R, now, clock, kind, programs } = ctx;
    const b = treeBuilder('', ['root', 'root', 'drwxr-xr-x']);
    const account = f.account;
    const isRoot = f.user === 'root';
    const stampOf = (t) => (now === null ? '' : `${syslogStamp(t)} `);
    const isoOf = (t) => (now === null ? '' : `${isoStamp(t)} `);
    const ageOf = (t) => (now === null ? 0 : Math.max(0, now - t));
    const lines = [];

    // Time line: boot on a working morning 1 to 30 days ago; routine jobs in working hours since
    const { boot, bootDay, upDays, uptimeSeconds, login, onDay, ago } = clock;
    // A kind with its own dressing (till, NAS, door controller): null for every other kind, which then reads as before
    const dress = KIND_DRESS[kind.id] ? KIND_DRESS[kind.id](ctx) : null;
    // Scanned programs that are the kind's own product (ownProduct): the dressing is all they get
    const absorbed = new Set(dress?.scan.programs || []);
    const generic = programs.filter(p => !absorbed.has(p));
    // An account with the name of one of the kind's service users or groups is that user or group: its numbers and home
    const asUser = dress?.users.find(u => u[0] === account);
    const asGroup = dress?.groups.find(g => g[0] === account);
    const uid = asUser ? asUser[1] : f.uid;
    const gid = asUser ? asUser[2] : asGroup ? asGroup[1] : uid;
    const home = asUser ? asUser[4] : `/home/${account}`;
    const member = !dress ? [] : [...new Set([...dress.member, ...(asUser ? dress.groups.filter(g => g[2].includes(account)).map(g => g[0]) : [])])]
        .filter(g => g !== account);

    // Users and groups
    const extraUsers = extraAccounts(generic, R);
    const kindUsers = (dress?.users || []).filter(u => u[0] !== account);
    const passwd = [...SYSTEM_USERS, ...kindUsers, ...extraUsers].map(u => fill(T.passwd, { name: u[0], uid: u[1], gid: u[2], gecos: u[3], home: u[4], shell: u[5] }));
    const kindGroups = (kind.groups || []).filter(g => SYSTEM_GROUPS.some(s => s[0] === g));
    const groups = isRoot ? ['root'] : [account, ...kindGroups, ...member];
    if (!SYSTEM_USERS.some(u => u[0] === account)) {
        const gecos = plainText(f.displayName, 40).replace(/[:,\\]/g, ' ').trim();
        passwd.push(fill(T.passwd, { name: account, uid, gid, gecos: asUser ? asUser[3] : `${gecos},,,`, home, shell: '/bin/bash' }));
    }
    const groupLines = [...SYSTEM_GROUPS, ...extraUsers.map(u => [u[0], u[2]])].map(([g, gid]) =>
        fill(T.group, { name: g, gid, members: !isRoot && kindGroups.includes(g) ? account : '' }));
    if (dress) {
        // The kind's own groups after the system ones; its service accounts and the session's account as members
        const kindGroupLines = [];
        for (const [g, gid, members] of dress.groups) {
            const list = [...members.filter(m => m !== account), ...(!isRoot && member.includes(g) ? [account] : [])];
            const at = [...SYSTEM_GROUPS, ...extraUsers.map(u => [u[0], u[2]])].findIndex(x => x[0] === g);
            const line = fill(T.group, { name: g, gid, members: list.join(',') });
            if (at >= 0) groupLines[at] = line; else kindGroupLines.push(line);
        }
        groupLines.splice(SYSTEM_GROUPS.length, 0, ...kindGroupLines);
    }
    if (!asGroup && !SYSTEM_GROUPS.some(g => g[0] === account)) groupLines.push(fill(T.group, { name: account, gid, members: '' }));

    // /etc
    const hosts = [`${pad('127.0.0.1', 16)}localhost`];
    if (f.address) hosts.push(`${pad(f.address, 16)}${f.host}`);
    b.put(['etc', 'hostname'], fileNode('hostname', [f.host], 'root', 'root', '-rw-r--r--', { age: ageOf(boot) }));
    b.put(['etc', 'hosts'], fileNode('hosts', hosts));
    b.put(['etc', 'os-release'], fileNode('os-release', T.osRelease.map(t => fill(t, { os: ctx.os, version: ctx.osVersion }))));
    b.put(['etc', 'passwd'], fileNode('passwd', passwd));
    b.put(['etc', 'group'], fileNode('group', groupLines));
    b.put(['etc', 'shadow'], fileNode('shadow', [], 'root', 'shadow', '-rw-r-----', { deny: 'shadow' }));
    b.put(['etc', 'gshadow'], fileNode('gshadow', [], 'root', 'shadow', '-rw-r-----', { deny: 'shadow' }));
    b.put(['etc', 'resolv.conf'], fileNode('resolv.conf', T.resolv));
    b.put(['etc', 'timezone'], fileNode('timezone', [T.timezone]));
    b.put(['etc', 'issue'], fileNode('issue', [fill(T.issue, { os: ctx.os, version: ctx.osVersion }), '']));
    b.put(['etc', 'motd'], fileNode('motd', T.motd.map(t => fill(t, { os: ctx.os }))));
    b.put(['etc', 'crontab'], fileNode('crontab', T.crontab));
    b.put(['etc', 'sudoers'], fileNode('sudoers', T.sudoers, 'root', 'root', '-r--r-----', { deny: 'admin' }));

    // Disks
    const rd = R('disks');
    const diskKb = rd.pick([20509264, 30832548, 41021664, 61611820]);
    const usedKb = Math.floor(diskKb * (rd.int(18, 62) / 100));
    // One memory figure: meminfo, free, ps %MEM and the tmpfs sizes (/run a tenth, /dev/shm half, as the kernel sizes them)
    const memKb = R('memory').pick([2015812, 4025356, 8148020]);
    const runKb = Math.floor(memKb / 40) * 4;
    const runUsed = rd.int(800, 1400);
    const mounts = [mountOf('/dev/sda1', 'ext4', diskKb, usedKb, '/')];
    const fstab = [...T.fstab, fill(T.fstabLine, { source: '/dev/sda1', target: '/', type: 'ext4', options: 'errors=remount-ro', pass: 1 })];
    if (kind.disk) {
        const target = kind.disk === 'srv' ? '/srv' : '/var/lib';
        const rx = R('disks:data');
        const size = rx.pick([102687672, 205375344, 514937552]);
        mounts.push(mountOf('/dev/sdb1', 'ext4', size, Math.floor(size * (rx.int(12, 55) / 100)), target));
        fstab.push(fill(T.fstabLine, { source: '/dev/sdb1', target, type: 'ext4', options: 'defaults', pass: 2 }));
    }
    if (dress?.disk) {
        mounts.push(dress.disk.mount);
        fstab.push(fill(T.fstabLine, { source: dress.disk.mount.source, target: dress.disk.mount.target, type: 'ext4', options: 'defaults', pass: 2 }));
    }
    mounts.push(mountOf('tmpfs', 'tmpfs', runKb, runUsed, '/run'), mountOf('tmpfs', 'tmpfs', Math.floor(memKb / 8) * 4, 0, '/dev/shm'));
    b.put(['etc', 'fstab'], fileNode('fstab', fstab));
    for (const extra of kind.files || []) {
        const name = extra.path[extra.path.length - 1];
        if (extra.dir) b.put(extra.path, dirNode(name, 'root', 'root', name.startsWith('.') ? 'drwxrwxrwt' : 'drwxr-xr-x'));
        else b.put(extra.path, fileNode(name, extra.lines()));
    }

    // Home folders
    if (!SYSTEM_USERS.some(u => u[0] === account)) {
        const homePath = home.slice(1).split('/');
        b.folder(['home']);
        b.put(homePath, dirNode(homePath[homePath.length - 1], account, account, 'drwxr-x---'));
        dotfiles(b, homePath, account, R('home'), ageOf(boot - R('home:age').int(86400 * 20, 86400 * 300)));
        const rh = R('home:dirs');
        const wanted = kind.home.filter(() => rh.chance(0.8));
        for (const d of wanted) b.put([...homePath, d], dirNode(d, account, account));
        if (kind.id === 'office_pc') {
            b.put([...homePath, '.config'], dirNode('.config', account, account, 'drwx------'));
            b.put([...homePath, '.config', 'user-dirs.dirs'], fileNode('user-dirs.dirs', T.userDirs, account, account, '-rw-------'));
        }
    } else {
        b.folder(['home']);
    }
    b.put(['root'], dirNode('root', 'root', 'root', 'drwx------', { deny: 'admin' }));
    dotfiles(b, ['root'], 'root', R('home:root'), 0, true);
    b.put(['tmp'], dirNode('tmp', 'root', 'root', 'drwxrwxrwt'));
    b.put(['opt'], dirNode('opt'));

    // Processes: pid 1, a few kernel threads and the system services in one band; each program, and each of the
    // kind's own, from its own stream; the player's session in a band above them all. A pid already shown stays.
    const procs = [];
    const taken = new Set();
    const rp = R('pids');
    const place = (want, step) => { let p = want; while (taken.has(p)) p += step; taken.add(p); return p; };
    const proc = (user, command, ppid, start, extra = {}, want = null) => {
        const mine = { pid: 0, ppid, user, command, start, ...extra };
        mine.pid = place(want ?? (procs.length < 4 ? procs.length + 1 : rp.int(3, 40) + Math.max(...taken)), 1);
        procs.push(mine);
        return mine;
    };
    const init = proc('root', '/sbin/init', 0, boot);
    proc('root', '[kthreadd]', 0, boot, { kernel: true });
    proc('root', '[rcu_gp]', 2, boot, { kernel: true });
    proc('root', '[kworker/0:1-events]', 2, boot, { kernel: true });
    const journald = proc('root', '/lib/systemd/systemd-journald', 1, boot, {}, rp.int(180, 260));
    const timesync = proc('systemd-timesync', '/lib/systemd/systemd-timesyncd', 1, boot + 3);
    proc('root', '/usr/sbin/cron -f', 1, boot + 4);
    const rsyslog = proc('root', '/usr/sbin/rsyslogd -n -iNONE', 1, boot + 4);
    const logind = proc('root', '/lib/systemd/systemd-logind', 1, boot + 4);
    proc('messagebus', '/usr/bin/dbus-daemon --system --address=systemd: --nofork --nopidfile --systemd-activation --syslog-only', 1, boot + 4);
    proc('root', '/sbin/agetty -o -p -- \\u --noclear - linux', 1, boot + 6, { tty: 'tty1' });
    for (const [user, command] of [...(kind.procs || []), ...(dress?.procs || [])]) proc(user, command, 1, boot + 5, {}, R(`pid:${command}`).int(400, 2800));
    for (const p of generic) {
        const main = proc(p.user === 'www-data' ? 'root' : p.user, p.command, 1, boot + 6, {}, R(`pid:${p.key}`).int(400, 2800));
        p.pid = main.pid;
        if (p.user === 'www-data') for (let i = 0; i < Math.min(p.workers, 3); i++) proc('www-data', p.command, main.pid, boot + 6, {}, main.pid + 1 + i);
    }
    // A port of the kind's own product is its main process's, under the name `ps` shows
    for (const p of absorbed) {
        const { main, config, log } = dress.scan;
        const own = procs.find(x => x.command.split(' ')[0].endsWith(`/bin/${main}`));
        Object.assign(p, { pid: own.pid, daemon: main, config, log });
    }
    // The session: a reverse shell (no tty, not a login) or an ssh login (sshd's two processes, then a login shell
    // on pts/0). The ps line for the command typed is the tool's own, so none is made here.
    const rs = R('session');
    let sessionPid = rs.int(3200, 6000);
    let sshProg = programs.find(p => p.ssh);
    if (ctx.opened === 'signin' && !sshProg) {
        sshProg = { ssh: true, key: 'sshd', daemon: 'sshd', user: 'root', command: '/usr/sbin/sshd -D', ports: [{ port: 22, proto: 'tcp', name: 'ssh' }], implied: true };
        sshProg.pid = proc('root', sshProg.command, 1, boot + 6, {}, R('pid:sshd').int(400, 2800)).pid;
    }
    let shell;
    let sessionParent = init;
    let sshUser = null;
    if (ctx.opened === 'signin') {
        sessionParent = proc('root', `sshd: ${f.user} [priv]`, sshProg.pid, login, { session: true }, sessionPid++);
        sshUser = isRoot ? sessionParent : proc(f.user, `sshd: ${f.user}@pts/0`, sessionParent.pid, login, { session: true }, sessionPid++);
        shell = proc(f.user, '-bash', sshUser.pid, login, { tty: 'pts/0', session: true }, sessionPid++);
    } else {
        shell = proc(f.user, 'bash', 1, login, { session: true }, sessionPid++);
    }
    // Each sign-in going out through this machine has its own client program, started from the session's shell
    const clients = new Map();
    for (const t of (Array.isArray(f.through) ? f.through : []).filter(x => x.signin)) {
        const address = t.peer.address;
        const { program, command } = signinClient(t, false);
        const pid = freePid(procs, shell.pid + R(`hop:${address}`).int(2, 90), 1);
        clients.set(t, { program, pid: proc(f.user, command, shell.pid, login, { tty: shell.tty, session: true }, pid).pid });
    }
    const newest = Math.max(shell.pid, ...[...clients.values()].map(p => p.pid));
    procs.sort((x, y) => x.pid - y.pid);
    const processes = procs.map(p => procFact(p, R(`proc:${p.pid}:${p.command}`), now, memKb));
    const lastPid = newest + rs.int(1, 30);

    // Sockets: each scanned service on its program; the player's own connection
    const sockets = [];
    for (const p of programs) for (const x of p.ports) {
        sockets.push({ proto: x.proto, address: '0.0.0.0', port: x.port, state: x.proto === 'udp' ? 'UNCONN' : 'LISTEN', pid: p.pid, program: p.daemon });
    }
    // Several listeners on the kind's one main process: a descriptor each
    const held = sockets.filter(s => programs.some(p => absorbed.has(p) && p.pid === s.pid));
    if (held.length > 1) held.forEach((s, i) => { s.fd = 3 + i; });
    // A scanned row listens only where its scan showed a port open: a sign-in it never saw keeps its connection alone
    if (sshProg?.implied && !ctx.scanned) sockets.push({ proto: 'tcp', address: '0.0.0.0', port: 22, state: 'LISTEN', pid: sshProg.pid, program: 'sshd' });
    const ephemeral = linkEnd(f, rs.int(40000, 60999));
    if (f.address && f.from && ctx.opened === 'signin') {
        sockets.push({ proto: 'tcp', address: f.at || f.address, port: 22, state: 'ESTABLISHED', pid: sshUser.pid, program: 'sshd', peer: { address: f.from, port: ephemeral } });
    } else if (f.address && f.from) {
        sockets.push({ proto: 'tcp', address: f.at || f.address, port: ephemeral, state: 'ESTABLISHED', pid: shell.pid, program: 'bash', peer: { address: f.from, port: ctx.lport } });
    }
    throughSockets(sockets, f, shell, 'bash', t => clients.get(t));

    // /etc per program, logs
    for (const p of generic) {
        if (p.ssh) {
            b.put(p.config, fileNode('sshd_config', T.sshd.filter((t, i) => i > 0 || p.product).map(t => fill(t, { product: p.title, port: p.ports[0].port }))));
            continue;
        }
        const setting = p.settings.map(k => fill(T.confKind[k], { daemon: p.daemon }));
        const conf = [...T.conf.map(t => fill(t, { product: p.title, daemon: p.daemon, user: p.user, workers: p.workers })),
            ...p.ports.map(x => fill(T.confListen, { port: x.port })), ...setting,
            ...T.confLog.map(t => fill(t, { log: `/${p.log.join('/')}` }))];
        b.put(p.config, fileNode(`${p.daemon}.conf`, conf, 'root', 'root', '-rw-r--r--', { age: ageOf(boot - R(`conf:${p.key}`).int(86400, 86400 * 90)) }));
        const log = [];
        const started = boot + 6;
        const svc = (t, i, v) => log.push(fill(T.svcLog, { stamp: isoOf(t), msg: fill(T.svcMsg[i], v) }));
        svc(started, 0, { product: p.title });
        svc(started, 1, { conf: `/${p.config.join('/')}` });
        for (const x of p.ports) svc(started + 1, 2, { port: x.port });
        svc(started + 1, 3, { n: p.workers });
        for (let d = Math.min(upDays, 6) - 1; d >= 0; d--) {
            const day = ago(d, `log:${p.key}`);
            const t = day.at(9, 16);
            const i = day.r.pick([4, 5, 6]);
            const n = day.r.int(3, 240);
            if (now !== null && t > now - 60) continue;
            svc(t, i, { n });
        }
        const readable = R(`logdir:${p.key}`).chance(0.5);
        b.put(p.log.slice(0, -1), dirNode(p.daemon, p.user, 'adm', 'drwxr-x---', readable ? {} : { deny: 'admin' }));
        b.put(p.log, fileNode(`${p.daemon}.log`, log, p.user, 'adm', readable ? '-rw-r--r--' : '-rw-r-----',
            readable ? {} : { deny: 'admin' }));
        if (kind.id === 'web_server' || p.user === 'www-data') {
            b.put(['var', 'www', 'html', 'index.html'], fileNode('index.html', T.indexHtml.map(t => fill(t, { product: p.title })), 'www-data', 'www-data'));
        }
        // A service account's home (passwd lists it, extraAccounts) is there too, closed to everyone but it and root
        if (kind.id === 'database' || extraUsers.some(u => u[0] === p.user && u[4] === `/var/lib/${p.daemon}`)) {
            b.put(['var', 'lib', p.daemon], dirNode(p.daemon, p.user, p.user, 'drwx------', { deny: 'admin' }));
        }
        if (kind.id === 'printer') b.put(['var', 'spool', p.daemon], dirNode(p.daemon, p.user, p.user, 'drwx--x---', { deny: 'admin' }));
        if (p.product) {
            b.put(['opt', p.daemon], dirNode(p.daemon));
            b.put(['opt', p.daemon, 'VERSION'], fileNode('VERSION', [fill(T.version, { product: p.product, version: p.version || '1.0' })]));
        }
    }
    if (kind.id === 'file_server') {
        const rt = R('share');
        for (const topic of ['forms', 'templates', 'policies'].filter(() => rt.chance(0.75))) {
            b.put(['srv', 'share', topic], dirNode(topic, 'root', 'users', 'drwxrwsr-x'));
            b.put(['srv', 'share', topic, 'README.txt'], fileNode('README.txt', T.readme.map(t => fill(t, { topic })), 'root', 'users'));
        }
    }

    // System logs
    const k = (t, mono, msg) => lines.push({ t, text: fill(T.kernel, { stamp: stampOf(t), host: f.host, mono, msg }) });
    const s = (t, procName, procPid, msg) => lines.push({ t, text: fill(T.syslog, { stamp: stampOf(t), host: f.host, proc: procName, pid: procPid, msg }) });
    const unit = (i, v = {}) => fill(T.units[i], v);
    k(boot, '    0.000000', fill(T.msg.linux, { kernel: ctx.kernel, os: ctx.os }));
    k(boot, '    0.000000', fill(T.msg.cmdline, { kernel: ctx.kernel }));
    const rk = R('kernel');
    k(boot, `    0.${rk.int(100000, 499999)}`, fill(T.msg.memory, { kb: memKb - rk.int(80000, 120000) }));
    k(boot + 1, `    1.${rk.int(100000, 999999)}`, T.msg.ext4);
    const inodes = rk.int(120000, 900000);
    s(boot + 1, 'systemd-fsck', rk.int(150, 179), fill(T.msg.fsck, { a: rk.int(40000, inodes / 2), b: inodes, c: Math.floor(usedKb / 4), d: Math.floor(diskKb / 4) }));
    s(boot + 2, 'systemd', 1, fill(T.msg.started, { unit: unit(0) }));
    s(boot + 3, 'systemd', 1, fill(T.msg.started, { unit: unit(3) }));
    s(boot + 4, 'systemd', 1, fill(T.msg.started, { unit: unit(1) }));
    s(boot + 4, 'rsyslogd', rsyslog.pid, fill(T.msg.rsyslog, { v: `8.2302.${rk.int(0, 3)}`, pid: rsyslog.pid }));
    s(boot + 4, 'systemd', 1, fill(T.msg.started, { unit: unit(2) }));
    s(boot + 4, 'systemd', 1, fill(T.msg.started, { unit: unit(12) }));
    for (const u of dress?.units || []) s(boot + 5, 'systemd', 1, fill(T.msg.started, { unit: u }));
    for (const p of generic) s(boot + 6, 'systemd', 1, fill(T.msg.started, { unit: p.ssh ? unit(9) : unit(10, { product: p.title }) }));
    s(boot + 6, 'systemd', 1, fill(T.msg.reached, { unit: unit(11) }));
    const syncAt = boot + rk.int(20, 50);
    if (now !== null) s(syncAt, 'systemd-timesyncd', timesync.pid, fill(T.msg.timesync, { date: `${isoStamp(boot + 40)} GMT` }));
    const routine = [[4, 0], [6, 2], [7, 3], [8, 4]];
    for (let d = Math.min(upDays, 3) - 1; d >= 0; d--) {
        const day = ago(d, 'routine');
        const [ui, id] = day.r.pick(routine);
        const t = day.at(9, 16);
        const t2 = t + day.r.int(2, 40);
        const t3 = t + day.r.int(41, 60);
        const base = day.at(10, 15);
        const h = base - (((base % 3600) + 3600) % 3600) + 17 * 60;
        const cronRunPid = day.r.int(1000, 30000);
        if (now === null || h < now - 60) s(h, 'CRON', cronRunPid, T.msg.cronRun);
        if (now !== null && t > now - 120) continue;
        s(t, 'systemd', 1, fill(T.msg.starting, { unit: unit(ui) }));
        s(t2, 'systemd', 1, fill(T.msg.deactivated, { unit: T.unitIds[id] }));
        s(t3, 'systemd', 1, fill(T.msg.finished, { unit: unit(ui) }));
    }
    const sessionNo = rs.int(1, 40);
    if (now !== null && ctx.opened === 'signin') s(login, 'systemd-logind', logind.pid, fill(T.msg.session, { n: sessionNo, user: f.user }));
    lines.sort((a, c) => a.t - c.t);
    const syslog = lines.map(l => l.text).slice(-58);
    const kern = lines.filter(l => / kernel: /.test(l.text)).map(l => l.text);
    const auth = [];
    const cronPid = R('cron').int(1000, 30000);
    const authTimes = [];
    for (let d = Math.min(upDays, 2); d >= 0; d--) { const t = ago(d, 'auth').at(10, 15); if (t > boot && (now === null || t < now - 60)) authTimes.push(t); }
    for (const t of authTimes.sort((a, c) => a - c).slice(-2)) {
        auth.push(fill(T.syslog, { stamp: stampOf(t), host: f.host, proc: 'CRON', pid: cronPid, msg: T.msg.pamOpen }));
        auth.push(fill(T.syslog, { stamp: stampOf(t + 1), host: f.host, proc: 'CRON', pid: cronPid, msg: T.msg.pamClose }));
    }
    if (ctx.opened === 'signin') {
        auth.push(fill(T.syslog, { stamp: stampOf(login), host: f.host, proc: 'sshd', pid: sessionParent.pid,
            msg: fill(T.msg.own, { via: 'sshd', user: f.user, uid: isRoot ? 0 : uid }) }));
        auth.push(fill(T.syslog, { stamp: stampOf(login), host: f.host, proc: 'systemd-logind', pid: logind.pid, msg: fill(T.msg.session, { n: sessionNo, user: f.user }) }));
    }
    b.put(['var', 'log'], dirNode('log', 'root', 'syslog', 'drwxrwxr-x'));
    const logFile = (name, content, readable = false) => b.put(['var', 'log', name], fileNode(name, content, readable ? 'root' : 'syslog', 'adm',
        readable ? '-rw-r--r--' : '-rw-r-----', readable ? {} : { deny: 'admin' }));
    logFile('syslog', syslog);
    logFile('kern.log', kern);
    logFile('auth.log', auth);

    // Packages
    const rv = R('packages');
    const pkgs = [['base-files', `12.${rv.int(1, 9)}+bm${rv.int(1, 4)}`], ['tzdata', `2026${rv.pick(['a', 'b', 'c'])}-0+bm12u1`],
        ['ca-certificates', `2025${p2(rv.int(1, 12))}${p2(rv.int(1, 28))}`], ['man-db', `2.11.${rv.int(0, 2)}-${rv.int(1, 3)}`]];
    const upd = pkgs[rv.int(0, 2)];
    pkgs.push(...(dress?.packages || []));
    for (const p of generic) if (p.product) pkgs.push([p.daemon, p.version || '1.0']);
    const installedAt = installTime(R, clock);
    const dpkg = [fill(T.dpkg, { stamp: isoOf(installedAt), msg: T.dpkgMsg[0] })];
    pkgs.forEach(([pkg, version], i) => {
        dpkg.push(fill(T.dpkg, { stamp: isoOf(installedAt + i * 7 + 2), msg: fill(T.dpkgMsg[2], { pkg, version }) }));
        dpkg.push(fill(T.dpkg, { stamp: isoOf(installedAt + i * 7 + 5), msg: fill(T.dpkgMsg[1], { pkg, version }) }));
    });
    logFile('dpkg.log', dpkg, true);
    const updAt = onDay(bootDay - 1, 'apt').at(9, 16);
    b.put(['var', 'log', 'apt'], dirNode('apt'));
    b.put(['var', 'log', 'apt', 'history.log'], fileNode('history.log', T.aptHistory.map(t => fill(t, {
        date: now === null ? '' : isoStamp(updAt), pkg: upd[0], old: `${upd[1]}~1`, new: upd[1]
    })).filter(l => !/-\w+: $/.test(l))));

    // /proc
    const rc = R('cpu');
    const cores = rc.pick([1, 2, 2, 4]);
    const ghz = rc.pick(['2.10', '2.40', '2.60', '3.00']);
    const cache = rc.pick([16384, 32768]);
    const cpu = [];
    for (let n = 0; n < cores; n++) cpu.push(...T.proc.cpu.map(t => fill(t, { n, ghz, mhz: Math.round(Number(ghz) * 1000), cache, cores })));
    const rm = R('memory:use');
    const freeKb = Math.floor(memKb * (rm.int(20, 55) / 100));
    const swapKb = R('swap').pick([0, 998396, 2097148]);
    const memory = { total: memKb, free: freeKb, available: freeKb + Math.floor(memKb * 0.2), buffers: rm.int(20000, 90000),
        cached: rm.int(300000, 900000), shared: runUsed + rm.int(200, 4000), swapTotal: swapKb, swapFree: swapKb };
    const mem = [['MemTotal', memory.total], ['MemFree', memory.free], ['MemAvailable', memory.available], ['Buffers', memory.buffers],
        ['Cached', memory.cached], ['SwapCached', 0], ['SwapTotal', swapKb], ['SwapFree', swapKb], ['Shmem', memory.shared]]
        .map(([name, v]) => fill(T.proc.mem, { name, value: String(v).padStart(23 - name.length) }));
    const rl = R('load');
    const upText = `${uptimeSeconds}.${p2(rl.int(0, 99))}`;
    const idle = `${Math.floor(uptimeSeconds * cores * 0.93)}.${p2(rl.int(0, 99))}`;
    // One load average, for /proc/loadavg, uptime and w
    const loads = [0, 1, 2].map(() => `0.${p2(rl.int(0, 35))}`);
    const load = () => loads.shift();
    const loadFact = loads.slice();
    b.put(['proc'], dirNode('proc', 'root', 'root', 'dr-xr-xr-x', { bytes: 0 }));
    const procFile = (name, content) => b.put(['proc', name], fileNode(name, content, 'root', 'root', '-r--r--r--', { bytes: 0 }));
    procFile('version', [fill(T.proc.version, { kernel: ctx.kernel, os: ctx.os })]);
    procFile('cpuinfo', cpu);
    procFile('meminfo', mem);
    procFile('uptime', [fill(T.proc.uptime, { up: upText, idle })]);
    procFile('loadavg', [fill(T.proc.loadavg, { a: load(), b: load(), c: load(), count: processes.length, last: lastPid })]);
    procFile('mounts', mounts.map(m => fill(T.proc.mounts, { source: m.source, target: m.target, type: m.type, options: m.type === 'tmpfs' ? 'rw,nosuid,nodev' : 'rw,relatime' })));

    if (dress) {
        dress.put(b, { stampOf, isoOf, ageOf, account, isRoot, mountOf: (target) => mounts.find(m => m.target === target) });
        for (const [name, mode, group] of dress.devices) b.put(['dev', name], fileNode(name, [], 'root', group, mode, { bytes: 0 }));
    }
    stubRoot(b, [...procs.map(p => p.command), ...(dress?.commands || [])], R, ctx.kernel);
    // Dates: the system's own files from the install, what the kernel makes from the boot; logs and /tmp stay new
    const installAge = ageOf(installedAt);
    dateTree(b.root, (path) => {
        if (['proc', 'sys', 'dev', 'run'].includes(path[0])) return ageOf(boot);
        if (path[0] === 'tmp' || (path[0] === 'var' && path[1] === 'log')) return undefined;
        return installAge;
    });

    const env = [['SHELL', '/bin/bash'], ['PWD', isRoot ? '/root' : home], ['LOGNAME', f.user], ['HOME', isRoot ? '/root' : home],
        ['LANG', 'en_GB.UTF-8'], ['TERM', 'xterm-256color'], ['USER', f.user], ['SHLVL', '1'],
        ['PATH', isRoot ? '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin' : '/usr/local/bin:/usr/bin:/bin:/usr/local/games:/usr/games'],
        ['MAIL', `/var/mail/${f.user}`]];
    // An ssh sign-in sets the SSH_* and XDG_* variables; a reverse shell has none of them
    if (ctx.opened === 'signin') {
        if (f.address && f.from) env.push(['SSH_CLIENT', `${f.from} ${ephemeral} 22`], ['SSH_CONNECTION', `${f.from} ${ephemeral} ${f.at || f.address} 22`]);
        env.push(['SSH_TTY', '/dev/pts/0'], ['XDG_SESSION_ID', String(sessionNo)], ['XDG_SESSION_TYPE', 'tty'], ['XDG_SESSION_CLASS', 'user'],
            ['XDG_RUNTIME_DIR', `/run/user/${isRoot ? 0 : uid}`]);
    }
    env.push(['_', '/usr/bin/env']);
    const step = stepUp(ctx, dress);

    return {
        root: b.finish(),
        facts: {
            processes, sockets, mounts, env,
            // The live login is still on: minutes null. A reverse shell is no login at all.
            logins: ctx.opened === 'signin' ? [{ user: f.user, tty: 'pts/0', from: f.from, secondsAgo: now === null ? null : now - login, minutes: null }] : [],
            session: { signin: ctx.opened === 'signin', tty: ctx.opened === 'signin' ? 'pts/0' : '?', pid: shell.pid },
            // A dressed kind's own group numbers, as /etc/group has them (session-tools gidOf)
            ...(dress ? { groupIds: Object.freeze(Object.fromEntries(dress.groups.map(g => [g[0], g[1]]))) } : {}),
            groups, cron: isRoot ? [] : step.cron, sudo: isRoot ? ['(ALL : ALL) ALL'] : step.sudo, uptimeSeconds, memory, load: loadFact
        },
        services: programs.map(p => ({ ports: p.ports.map(x => x.port), pid: p.pid, config: p.config, log: p.log })),
        ...(asUser ? { account: { uid, home } } : {})
    };
}

function dotfiles(b, home, owner, r, age, root = false) {
    const extra = T.bashrcExtra.filter(() => r.chance(0.6));
    const editor = r.pick(['nano', 'vim.basic']);
    const bashrc = [...T.bashrc, ...extra].map(t => fill(t, { size: r.pick([500, 1000, 2000]), filesize: r.pick([1000, 2000, 4000]), editor }));
    b.put([...home, '.bashrc'], fileNode('.bashrc', bashrc, owner, owner, '-rw-r--r--', { age }));
    b.put([...home, '.profile'], fileNode('.profile', T.profile, owner, owner, '-rw-r--r--', { age }));
    if (!root) {
        b.put([...home, '.bash_logout'], fileNode('.bash_logout', T.bashLogout, owner, owner, '-rw-r--r--', { age }));
        if (r.chance(0.5)) b.put([...home, '.selected_editor'], fileNode('.selected_editor', [fill(T.editor, { editor })], owner, owner));
    }
}

function mountOf(source, type, size, used, target) {
    const avail = Math.max(0, size - used - (type === 'tmpfs' ? 0 : Math.floor(size * 0.05)));
    return { source, type, size, used, avail, percent: size ? Math.ceil((used / size) * 100) : 0, target };
}

function procFact(p, r, now, memKb) {
    const kernel = !!p.kernel;
    // A session's own processes are small and have barely run; daemons a few MB, a service's main process more
    const rss = kernel ? 0 : p.command === 'smss.exe' ? r.int(900, 1200) : p.command === 'dwm.exe' ? r.int(38000, 90000) : p.session ? r.int(3200, 5600) : /^\/sbin\/agetty|cron|dbus|timesync/.test(p.command) ? r.int(1800, 4400) : r.int(4000, 16000);
    const vsz = kernel ? 0 : rss + r.int(4000, 200000);
    const cpuSecs = kernel ? r.int(0, 30) : p.session ? 0 : r.int(0, 400);
    return {
        pid: p.pid, ppid: p.ppid, user: p.user,
        cpu: p.self ? 0 : Math.round(r.next() * (kernel ? 2 : 6)) / 10,
        mem: Math.round((rss / memKb) * 1000) / 10,
        vsz, rss, tty: p.tty || '?',
        stat: kernel ? 'I<' : p.self ? 'R+' : p.tty ? 'Ss+' : r.pick(['Ss', 'Ssl', 'S']),
        start: now === null ? '' : psStart(p.start, now),
        time: `${Math.floor(cpuSecs / 60)}:${p2(cpuSecs % 60)}`,
        command: p.command
    };
}

// ---------------------------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------------------------

const WIN_PORTS = [['echo', 7], ['ftp', 21], ['ssh', 22], ['telnet', 23], ['smtp', 25], ['domain', 53], ['http', 80], ['pop3', 110],
    ['epmap', 135], ['netbios-ssn', 139], ['imap', 143], ['https', 443], ['microsoft-ds', 445], ['ms-wbt-server', 3389]];

function windowsMachine(ctx) {
    const { f, R, now, clock, kind, programs } = ctx;
    const b = treeBuilder('C:', ['root', 'root', 'drwxr-xr-x']);
    const stampOf = (t) => (now === null ? '' : isoStamp(t));
    const { boot, bootDay, upDays, uptimeSeconds, login, onDay, ago } = clock;
    const deny = { deny: 'admin' };
    const acct = f.account;

    const hosts = [...T.winHosts, `${pad('127.0.0.1', 16)}localhost`];
    if (f.address) hosts.push(`${pad(f.address, 16)}${f.host}`);
    const etc = ['Windows', 'System32', 'drivers', 'etc'];
    b.put([...etc, 'hosts'], fileNode('hosts', hosts));
    b.put([...etc, 'networks'], fileNode('networks', T.winNetworks.slice(0, 10)));
    const known = WIN_PORTS.slice();
    for (const p of programs) for (const x of p.ports) if (!known.some(k => k[1] === x.port)) known.push([x.name, x.port]);
    b.put([...etc, 'services'], fileNode('services', [...T.winServices, ...known.sort((a, c) => a[1] - c[1])
        .map(([name, port]) => fill(T.winService, { name: pad(name, 17), port, proto: 'tcp' }))]));
    b.put([...etc, 'protocol'], fileNode('protocol', T.winProtocol));
    b.put(['Windows', 'win.ini'], fileNode('win.ini', T.winIni));
    b.put(['Windows', 'system.ini'], fileNode('system.ini', T.systemIni));
    b.put(['Windows', 'WindowsUpdate.log'], fileNode('WindowsUpdate.log', T.updateLog));
    const dism = onDay(bootDay - 1, 'dism');
    const dismAt = dism.at(9, 16);
    const dismPid = dism.r.int(1000, 9000);
    b.put(['Windows', 'Logs', 'DISM', 'dism.log'], fileNode('dism.log', [0, 1, 0, 1].map((i, n) => fill(T.dism, { stamp: stampOf(dismAt + n * 3),
        msg: fill(T.dismMsg[i], { pid: dismPid, tid: dismPid + 4 * dism.r.int(1, 90) }) })), 'root', 'root', '-rw-r--r--', deny));
    b.put(['Windows', 'Temp'], dirNode('Temp', 'root', 'root', 'drwxr-xr-x', deny));
    // One retail build and update revision for the whole machine: CBS, setupapi, ver and systeminfo agree
    const rb = R('build');
    const build = WIN_BUILDS[rb.int(0, WIN_BUILDS.length - 1)];
    const ubr = rb.int(2428, 4890);
    const cbsDay = onDay(bootDay - 1, 'cbs');
    const cbsAt = cbsDay.at(9, 16);
    const cbs = [0, 1, 2, 3, 4, 7, 6].map((i, n) => fill(T.cbs, { stamp: stampOf(cbsAt + n * cbsDay.r.int(1, 20)),
        msg: fill(T.cbsMsg[i], { version: `10.0.${build}.${ubr}`, path: 'C:\\Windows\\WinSxS', n: cbsDay.r.int(30000000, 31999999) }) }));
    b.put(['Windows', 'Logs', 'CBS', 'CBS.log'], fileNode('CBS.log', cbs, 'root', 'root', '-rw-r--r--', deny));
    b.put(['Windows', 'System32', 'LogFiles', 'Firewall', 'pfirewall.log'], fileNode('pfirewall.log', T.firewall, 'root', 'root', '-rw-r--r--', deny));
    b.put(['PerfLogs'], dirNode('PerfLogs'));
    b.put(['Windows', 'INF', 'setupapi.dev.log'], fileNode('setupapi.dev.log', T.setupapi.map(t => fill(t, { build, stamp: now === null ? '' : isoStamp(boot).replace(/-/g, '/') }))
        .filter(l => !/^(\[Boot Session: |<<<  Section end )\.500\]?$|^<<<  Section end \.812$|Session: \.500/.test(l))));
    const setupAt = installTime(R, clock);
    b.put(['Windows', 'Panther', 'setupact.log'], fileNode('setupact.log', T.setupactMsg.map((m, n) => fill(T.setupact, { stamp: stampOf(setupAt + n), msg: m })),
        'root', 'root', '-rw-r--r--', deny));
    b.put(['Program Files', 'Common Files'], dirNode('Common Files'));
    b.put(['Program Files (x86)'], dirNode('Program Files (x86)'));

    const userHome = ['Users', acct];
    b.put(userHome, dirNode(acct));
    const base = SCREENLESS_KINDS.includes(kind.id) ? [] : ['Desktop', 'Documents', 'Downloads'];
    const more = kind.id === 'office_pc' ? ['Music', 'Pictures', 'Videos', 'Favorites'].filter(function keep() { return this.chance(0.6); }, R('home:dirs')) : [];
    for (const d of [...base, ...more]) b.put([...userHome, d], dirNode(d));
    b.put([...userHome, 'AppData', 'Local', 'Temp'], dirNode('Temp'));
    b.put(['Users', 'Public', 'Documents'], dirNode('Documents'));

    // Processes
    // System processes in one band from their own stream; each program from its own; the session above them all
    const procs = [];
    const taken = new Set();
    const rp = R('pids');
    const place = (want) => { let p = 4 * Math.max(1, Math.floor(want / 4)); while (taken.has(p)) p += 4; taken.add(p); return p; };
    const proc = (user, command, ppid, start, tty = 'Services', want = null) => {
        const mine = { pid: place(want ?? (procs.length ? Math.max(...taken) + 4 * rp.int(20, 160) : 4)), ppid, user, command, start, tty };
        procs.push(mine);
        return mine;
    };
    const system = proc('SYSTEM', 'System', 0, boot);
    const smss = proc('SYSTEM', 'smss.exe', system.pid, boot);
    const wininit = proc('SYSTEM', 'wininit.exe', smss.pid, boot);
    const services = proc('SYSTEM', 'services.exe', wininit.pid, boot);
    proc('SYSTEM', 'lsass.exe', wininit.pid, boot);
    proc('SYSTEM', 'csrss.exe', smss.pid, boot);
    const svchosts = ['svchost.exe -k DcomLaunch -p', 'svchost.exe -k RPCSS -p', 'svchost.exe -k LocalServiceNetworkRestricted -p', 'svchost.exe -k netsvcs -p'];
    const byCommand = new Map();
    for (const c of svchosts) byCommand.set(c, proc(c.includes('LocalService') ? 'LOCAL SERVICE' : c.includes('RPCSS') ? 'NETWORK SERVICE' : 'SYSTEM', c, services.pid, boot + 5));
    byCommand.set('System', system);
    proc('SYSTEM', 'spoolsv.exe', services.pid, boot + 6);
    // The desk's own session: its logon processes, there whether or not anyone is signed in
    proc('SYSTEM', 'csrss.exe', smss.pid, boot + 7, 'Console');
    const winlogon = proc('SYSTEM', 'winlogon.exe', smss.pid, boot + 7, 'Console');
    proc('DWM-1', 'dwm.exe', winlogon.pid, boot + 8, 'Console');
    for (const p of programs) {
        if (p.builtin) {
            // Windows' own services: no config file or log of their own to show
            if (!byCommand.has(p.exe)) byCommand.set(p.exe, proc('SYSTEM', p.exe, services.pid, boot + 6, 'Services', R(`pid:${p.exe}`).int(4000, 12000)));
            p.pid = byCommand.get(p.exe).pid;
            p.config = null;
            p.log = null;
            continue;
        }
        p.pid = proc(p.user, p.exe, services.pid, boot + 6, 'Services', R(`pid:${p.key}`).int(4000, 12000)).pid;
        const dirPath = ['Program Files', p.folder];
        p.config = [...dirPath, `${camelOf(p.product) || p.name}.ini`];
        p.log = [...dirPath, 'logs', 'service.log'];
        b.put(p.config, fileNode(p.config[2], [...T.winIniConf.slice(0, 5).map(t => fill(t, { product: p.title, workers: p.workers })),
            ...p.ports.map(x => fill(T.winIniConf[5], { port: x.port })),
            ...T.winIniConf.slice(6).map(t => fill(t, { log: `C:\\${p.log.join('\\')}` }))]));
        b.put([...dirPath, 'README.txt'], fileNode('README.txt', T.winReadme.map(t => fill(t, { product: p.product, version: p.version || '1.0' }))));
        const started = boot + 30;
        const log = [[started, 0, { product: p.title }], [started, 1, { conf: `C:\\${p.config.join('\\')}` }],
            ...p.ports.map(x => [started + 1, 2, { port: x.port }]), [started + 1, 3, { n: p.workers }]];
        for (let d = Math.min(upDays, 5) - 1; d >= 0; d--) {
            const day = ago(d, `log:${p.key}`);
            const t = day.at(9, 16);
            const i = day.r.pick([4, 5, 6]);
            const n = day.r.int(3, 240);
            if (now === null || t < now - 60) log.push([t, i, { n }]);
        }
        b.put(p.log, fileNode('service.log', log.map(([t, i, v]) => fill(T.winSvcLog, { stamp: stampOf(t), msg: fill(T.svcMsg[i], v) })),
            'root', 'root', '-rw-r--r--', deny));
    }
    // The session: a reverse shell (cmd.exe with an outbound connection, on the desk's own Console session on an
    // office PC, else among the services) or a remote desktop sign-in (explorer and cmd.exe on RDP-Tcp#0, the
    // connection into 3389 owned by the TermService svchost)
    const signin = ctx.opened === 'signin';
    let rdp = signin ? programs.find(p => p.builtin && p.ports.some(x => x.port === 3389)) : null;
    if (signin && !rdp) {
        rdp = { implied: true, exe: BUILTIN_WIN[3389], ports: [{ port: 3389, proto: 'tcp', name: 'ms-wbt-server' }] };
        rdp.pid = proc('NETWORK SERVICE', rdp.exe, services.pid, boot + 6, 'Services', R(`pid:${rdp.exe}`).int(4000, 12000)).pid;
    }
    const rs = R('session');
    const sessionPid = 4 * rs.int(4000, 6000);
    const explorerParent = rs.int(1000, 2250) * 4;
    const desk = signin ? 'RDP-Tcp#0' : 'Console';
    const explorer = signin || kind.id === 'office_pc' ? proc(acct, 'explorer.exe', explorerParent, login, desk, sessionPid) : null;
    const shell = proc(acct, 'cmd.exe', explorer ? explorer.pid : services.pid, login, explorer ? desk : 'Services', sessionPid + 4 * rs.int(8, 60));
    proc(acct, 'conhost.exe 0x4', shell.pid, login, shell.tty, shell.pid + 4 * rs.int(1, 6));
    // Each sign-in going out through this machine has its own client program, started from the session
    const clients = new Map();
    for (const t of (Array.isArray(f.through) ? f.through : []).filter(x => x.signin)) {
        const address = t.peer.address;
        const { program, command } = signinClient(t, true);
        const pid = freePid(procs, shell.pid + 4 * R(`hop:${address}`).int(8, 90), 4);
        clients.set(t, { program, pid: proc(acct, command, shell.pid, login, shell.tty, pid).pid });
    }
    procs.sort((x, y) => x.pid - y.pid);
    const memKb = R('memory').pick([4193848, 8387640, 16776824]);
    const rm = R('memory:use');
    const freeKb = Math.floor(memKb * (rm.int(25, 55) / 100));
    const swapKb = Math.floor(memKb / 4);
    const memory = { total: memKb, free: freeKb, available: freeKb, buffers: 0, cached: 0, shared: 0, swapTotal: swapKb,
        swapFree: swapKb - rm.int(1000, 90000) };
    const processes = procs.map(p => procFact({ ...p, kernel: false }, R(`proc:${p.pid}:${p.command}`), now, memKb)).map(p => ({ ...p, stat: 'Running' }));

    const sockets = [];
    for (const p of programs) for (const x of p.ports) {
        sockets.push({ proto: x.proto, address: '0.0.0.0', port: x.port, state: x.proto === 'udp' ? '' : 'LISTENING', pid: p.pid, program: p.exe });
    }
    // What any Windows install listens on: RPC and its dynamic ports, and NetBIOS on the network address. A scanned
    // row listens only where its scan showed a port open, so none of these is added to it
    const own = (command) => procs.find(p => p.command === command).pid;
    const listen = (port, pid, program, address = '0.0.0.0') => {
        if (ctx.scanned) return;
        if (!sockets.some(s => s.proto === 'tcp' && s.port === port)) sockets.push({ proto: 'tcp', address, port, state: 'LISTENING', pid, program });
    };
    listen(135, byCommand.get(BUILTIN_WIN[135]).pid, 'svchost.exe');
    if (f.address && !f.address.includes(':')) listen(139, system.pid, 'System', f.address);
    [['lsass.exe'], ['wininit.exe'], [svchosts[3]], [svchosts[2]], ['spoolsv.exe'], ['services.exe']]
        .forEach(([command], i) => listen(49664 + i, own(command), command.split(' ')[0]));
    const ephemeral = linkEnd(f, rs.int(49152 + 700, 65000));
    // Remote sign-in off: the scan shows 3389 filtered (a firewall's drop), so a listener behind it fits the scan
    if (rdp?.implied && (!ctx.scanned || ctx.remoteFiltered)) sockets.push({ proto: 'tcp', address: '0.0.0.0', port: 3389, state: 'LISTENING', pid: rdp.pid, program: 'svchost.exe' });
    if (f.address && f.from && signin) {
        sockets.push({ proto: 'tcp', address: f.at || f.address, port: 3389, state: 'ESTABLISHED', pid: rdp.pid, program: 'svchost.exe', peer: { address: f.from, port: ephemeral } });
    } else if (f.address && f.from) {
        sockets.push({ proto: 'tcp', address: f.at || f.address, port: ephemeral, state: 'ESTABLISHED', pid: shell.pid, program: 'cmd.exe', peer: { address: f.from, port: ctx.lport } });
    }
    throughSockets(sockets, f, shell, 'cmd.exe', t => clients.get(t));

    const rd = R('disks');
    const size = rd.pick([126986236, 253972476, 499512316]);
    const used = Math.floor(size * (rd.int(22, 66) / 100));
    const profile = `C:\\Users\\${acct}`;
    const env = [['ALLUSERSPROFILE', 'C:\\ProgramData'], ['APPDATA', `${profile}\\AppData\\Roaming`], ['COMPUTERNAME', f.host.toUpperCase()],
        ['ComSpec', 'C:\\Windows\\system32\\cmd.exe'], ['HOMEDRIVE', 'C:'], ['HOMEPATH', `\\Users\\${acct}`],
        ['LOCALAPPDATA', `${profile}\\AppData\\Local`], ['NUMBER_OF_PROCESSORS', String(R('cpu').pick([2, 4, 8]))], ['OS', 'Windows_NT'],
        ['Path', 'C:\\Windows\\system32;C:\\Windows;C:\\Windows\\System32\\Wbem;C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\'],
        ['PATHEXT', '.COM;.EXE;.BAT;.CMD;.VBS;.VBE;.JS;.JSE;.WSF;.WSH;.MSC'], ['PROCESSOR_ARCHITECTURE', 'AMD64'],
        ['ProgramData', 'C:\\ProgramData'], ['ProgramFiles', 'C:\\Program Files'], ['PUBLIC', 'C:\\Users\\Public'],
        ['SystemDrive', 'C:'], ['SystemRoot', 'C:\\Windows'], ['TEMP', `${profile}\\AppData\\Local\\Temp`],
        ['TMP', `${profile}\\AppData\\Local\\Temp`], ['USERNAME', acct], ['USERPROFILE', profile], ['windir', 'C:\\Windows']];
    const installAge = now === null ? 0 : Math.max(0, now - setupAt);
    dateTree(b.root, (path, node) => (path.includes('Temp') || /\.log$|^logs$|^LogFiles$/i.test(node.name) ? undefined : installAge));

    return {
        root: b.finish(),
        facts: {
            processes, sockets, mounts: [mountOf('C:', 'NTFS', size, used, 'C:\\')], env,
            logins: signin ? [{ user: acct, tty: shell.tty.toLowerCase(), from: f.from, secondsAgo: now === null ? null : now - login, minutes: null }] : [],
            session: { signin, tty: shell.tty, pid: shell.pid },
            groups: f.admin ? ['BUILTIN\\Administrators', 'BUILTIN\\Users'] : ['BUILTIN\\Remote Desktop Users', 'BUILTIN\\Users'], cron: [], sudo: null, uptimeSeconds,
            build: `${build}.${ubr}`, memory, installed: stampOf(setupAt)
        },
        services: programs.map(p => ({ ports: p.ports.map(x => x.port), pid: p.pid, config: p.config, log: p.log }))
    };
}

// ---------------------------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------------------------

const freezeList = (list) => Object.freeze(list.map(v => (Array.isArray(v) ? Object.freeze(v.slice()) : isObj(v) ? Object.freeze({ ...v }) : v)));

/**
 * The machine for a row: `{ kind, root, facts, services }`. `f` is what session-fs has worked out (system,
 * account, user, admin, host, address, uid, seed, displayName, from); `ctx` carries the made-up OS names.
 * `root` is a mutable tree (session-fs freezes it); `facts` is frozen; `services` lists, for each program,
 * its ports, pid, config path and log path (for tests).
 */
export function machineFor(row, f, opts = {}, names = {}) {
    const kind = kindById(kindFor(row));
    // One stream per section, salted by the section's name (and a program's own key) only: never the kind or a
    // finding, so scanning more, time passing or a new kind leaves every number already shown where it was
    const R = (salt) => rng(f.seed, salt);
    const programs = programsFor(row, f.system, R);
    const now = clockOf(opts);
    const clock = timeline(f.seed, now, clockOf({ env: { when: opts?.env?.since } }));
    const opened = opts?.session?.opened === 'signin' ? 'signin' : 'attack';
    const lport = Number.isInteger(opts?.session?.lport) && opts.session.lport > 0 && opts.session.lport < 65536 ? opts.session.lport : 4444;
    const scanned = row?.scanned === true;
    const remoteFiltered = row?.kind === 'pc' && row?.remoteSignIn === false;
    const ctx = { f, name: str([row?.name].flat()[0]), R, now, clock, kind, programs, opened, lport, scanned, remoteFiltered, os: names.os || '', osVersion: names.version || '', kernel: names.kernel || '' };
    const m = f.system === 'windows' ? windowsMachine(ctx) : linuxMachine(ctx);
    const facts = {};
    for (const [k, v] of Object.entries(m.facts)) facts[k] = Array.isArray(v) ? freezeList(v) : v;
    // `account` only when the session's account is one of the kind's own users: its uid and home
    return { ...(m.account ? { account: m.account } : {}), kind: kind.id, root: m.root, facts: Object.freeze(facts), services: Object.freeze(m.services.map(s => Object.freeze(s))) };
}
