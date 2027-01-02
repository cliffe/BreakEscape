import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const NV = process.argv[2] + '/public/break_escape/js/minigames/network-view';
const FS = await import(pathToFileURL(NV + '/cli-gen/session-fs.js'));
const PRODUCTS = ['Harrow Webserve', 'Tallis Helpdesk', 'Brackley PrintPanel', 'Quell Records', 'Marsh Share', 'Oriel Vista Cam', 'Fenwick Gate', 'Lumen Tally', 'Pellam Portal', 'Cask Files'];
const KIND_NAMES = [['Intranet web server', 'device', [{ name: 'http', port: 80 }]], ['Reception desk PC', 'pc', [{ name: 'smb', port: 445 }]],
    ['Second floor printer', 'printer', [{ name: 'ipp', port: 631 }]], ['Records database', 'device', [{ name: 'sql', port: 5432 }]],
    ['Office file share', 'device', [{ name: 'smb', port: 445 }]], ['Car park camera', 'device', [{ name: 'rtsp', port: 554 }]],
    ['Office router', 'device', [{ name: 'http', port: 8080 }]], ['Spare box', 'device', [{ name: 'misc', port: 7000 }]]];
const ACCOUNTS = [['sam', 'Sam Okafor'], ['raffle', 'Raffle'], ['svc_print', 'Print Service'], ['ada', 'Ada Brook'], ['jo', 'Jo Vale']];
function makeRow(i) {
    const [name, kind, services] = KIND_NAMES[i % 8]; const [username, displayName] = ACCOUNTS[i % 5]; const product = PRODUCTS[i % 10];
    const linux = i % 3 !== 1;
    return { id: `zqid_${i}_row`, host: `HOST-${String(i).padStart(2, '0')}`, kind, name, address: `10.20.${i % 5}.${10 + i}`, scanned: true,
        services: [...(linux ? [{ name: 'ssh', port: 22 }] : [{ name: 'msrpc', port: 135 }]), ...services.map(s => ({ ...s, product, version: `${1 + (i % 4)}.${i % 7}` }))],
        session: { username, displayName, ...(i % 4 === 0 ? { access: 'admin' } : {}) } };
}
const out = {};
const variants = { plain: { env: { when: '2026-12-31 22:02 GMT' } }, signin: { env: { when: '2027-01-01 10:30 GMT' }, from: '10.20.9.9', session: { opened: 'signin' } },
    noclock: {}, unscanned: 'u', linux: { env: { when: '2026-12-31 22:02 GMT' }, system: 'linux' }, windows: { env: { when: '2026-12-31 22:02 GMT' }, system: 'windows' } };
for (let i = 0; i < 24; i++) for (const [v, opts] of Object.entries(variants)) {
    const row = opts === 'u' ? { ...makeRow(i), scanned: false } : makeRow(i);
    const fs = FS.fsFor(row, null, opts === 'u' ? { env: { when: '2026-12-31 22:02 GMT' }, from: '10.20.9.9' } : opts);
    const text = JSON.stringify({ kind: fs.kind, root: fs.root, facts: fs.facts });
    out[`${i} ${fs.kind} ${v}`] = createHash('sha256').update(text).digest('hex');
}
writeFileSync(process.argv[3], JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(out).length);
