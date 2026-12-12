// SIEM alert set reaches the dashboard through the real starter (sis01 review R1 M1, M2).
// startSiemMinigame is sliced out of systems/minigame-starters.js (its imports are too many to load)
// and run as written; the params it hands to MinigameFramework build the real SiemDashboardMinigame.
// Run with: node test/js/siem-alert-config-starter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const starters = readFileSync(join(js, 'systems/minigame-starters.js'), 'utf8');
const from = starters.indexOf('export function startSiemMinigame');
const to = starters.indexOf('export function startEhrTerminalMinigame');
assert.ok(from > 0 && to > from, 'found startSiemMinigame');
const startSiem = new Function('window', starters.slice(from, to).replace('export function', 'function') + '\nreturn startSiemMinigame;');

const base = dataUrl(`export class MinigameScene { constructor(c, p) { this.container = c; this.params = p || {}; } }`);
let siemSrc = readFileSync(join(js, 'minigames/siem/siem-dashboard-minigame.js'), 'utf8')
    .split(`'../framework/base-minigame.js'`).join(`'${base}'`)
    .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split(`'../../systems/game-clock.js'`).join(`'${dataUrl('export const currentClockText = () => "Tue 07:30";')}'`);
const { SiemDashboardMinigame } = await import(dataUrl(siemSrc));

// Run the real starter and build the dashboard from the params it passes on
function open(lockable, options) {
    let passed = null;
    const win = { MinigameFramework: { mainGameScene: {}, startMinigame: (_n, _c, p) => { passed = p; } }, gameAlert: () => {} };
    startSiem(win)(lockable, () => {}, options);
    assert.ok(passed, 'the starter called startMinigame');
    return new SiemDashboardMinigame(null, passed);
}
const lockable = (minigameData) => ({ scenarioData: { type: 'siem_dashboard', minigameData } });
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

test('sis01: the starter hands the northgate set to the dashboard (24 rows, four critical)', () => {
    const m = open(lockable({ alertConfig: 'northgate_2025_11', timeLimitSec: 240 }));
    assert.equal(m.alerts.length, 24);
    assert.deepEqual(m.alerts.filter((a) => a.critical).map((a) => a.id).length, 4);
    assert.ok(m.alerts.every((a) => /^NG-\d{3}$/.test(a.id)), 'northgate ids');
    assert.match(m.consoleTitle(), /LOG REPLAY: MON 3 NOV/);
});

test('sis01: critical alerts follow Ravi (PowerShell ~08:49, domain admin ~15:00, ransomware 22:15)', () => {
    const m = open(lockable({ alertConfig: 'northgate_2025_11' }));
    const by = (src) => m.alerts.find((a) => a.critical && a.source === src);
    assert.equal(by('FINWKS-047').timestamp.slice(0, 5), '08:49');
    assert.ok(Math.abs(mins(by('DC01').timestamp) - 15 * 60) <= 15, 'LSASS about 15:00');
    assert.equal(by('FILESERVER-02').timestamp.slice(0, 5), '22:15');
    const rdp = mins(by('FIREWALL-CORE').timestamp);
    assert.ok(rdp > mins(by('DC01').timestamp) && rdp < mins(by('FILESERVER-02').timestamp), 'RDP between domain admin and ransomware');
    // The drug library was pushed to the pumps through the clinical zone at 18:47, so the cross-zone hop is earlier
    assert.ok(rdp < mins('18:47'), 'RDP before the 18:47 pump library push');
    const times = m.alerts.map((a) => a.timestamp);
    assert.deepEqual([...times].sort(), times, 'rows are in time order');
});

test('sis01: the contractor VPN window opens before the 08:52 attacker login', () => {
    const m = open(lockable({ alertConfig: 'northgate_2025_11' }));
    const w = m.alerts.find((a) => a.source === 'VPN-GW');
    assert.ok(mins(w.timestamp) < mins('08:52'), w.timestamp);
});

test('other SIEM objects (no alertConfig) keep the seeded 16-row set', () => {
    const m = open(lockable({ timeLimitSec: 180 }));
    assert.equal(m.alerts.length, 16);
    assert.ok(m.alerts.every((a) => /^ALRT-/.test(a.id)));
    assert.equal(m.consoleTitle(), 'NORTHGATE TRUST // SIEM CONSOLE');
    const none = open(lockable(undefined));
    assert.equal(none.alerts.length, 16);
});

test('an options.alertConfig overrides the object, and an unknown name falls back to seeded', () => {
    assert.equal(open(lockable({}), { alertConfig: 'northgate_2025_11' }).alerts.length, 24);
    assert.equal(open(lockable({ alertConfig: 'no_such_set' })).alerts.length, 16);
});

test('restoreState sets the replay label from the restored rows, not the configured set', () => {
    const key = (readFileSync(join(js, 'minigames/siem/siem-dashboard-minigame.js'), 'utf8').match(/STATE_KEY\s*=\s*'([^']+)'/) || [])[1];
    assert.ok(key, 'found STATE_KEY');
    const row = (id) => ({ id, severity: 'LOW', timestamp: '07:12:00', source: 'X', description: 'd', critical: false, status: 'pending' });
    const hadWindow = 'window' in globalThis;
    const prev = globalThis.window;
    try {
        // Old save: seeded rows persisted, then the replay set configured: no Monday title over 07:12 rows
        globalThis.window = { gameState: { globalVariables: { [key]: { alerts: [row('ALRT-001')] } } } };
        const old = open(lockable({ alertConfig: 'northgate_2025_11' }));
        old.restoreState();
        assert.equal(old.logReplayLabel, '');
        assert.equal(old.consoleTitle(), 'NORTHGATE TRUST // SIEM CONSOLE');
        // New save: replay rows persisted, title stays
        globalThis.window = { gameState: { globalVariables: { [key]: { alerts: [row('NG-001')] } } } };
        const fresh = open(lockable({ alertConfig: 'northgate_2025_11' }));
        fresh.restoreState();
        assert.match(fresh.consoleTitle(), /LOG REPLAY: MON 3 NOV/);
    } finally {
        if (hadWindow) globalThis.window = prev; else delete globalThis.window;
    }
});
