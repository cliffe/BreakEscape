// R1 fix 4: an empty host is forgotten when its row or the network changes. Run: node test/js/console-r1fix-04.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { F, G, viewOf, setup, clone } from './support/console-r1fix.mjs';

function known() {
    const view = viewOf('swept_hosts');
    const t = setup(view);
    const offer = t.offers().find(o => o.action === 'scan');
    const hostId = offer.ids.hostId;
    F.recordResult(t.log, offer, { success: false, reason: 'not_needed' }, clone(view));
    t.draw();
    const line = `nmap ${G.hostAddress(view, hostId)}`;
    const chip = () => t.chips().includes(G.commandFor(offer, t.view));
    return { t, hostId, line, chip };
}
const row = (view, id) => view.hosts.find(r => r.id === id);
const changes = {
    services: (v, id) => { row(v, id).services = [...(row(v, id).services || []), { name: 'http', port: 80 }]; },
    state: (v, id) => { row(v, id).state = 'scanned'; },
    network: (v) => { v.networks = [...v.networks, { id: 'far_net', name: 'Far network', route: 'up', hosts: [] }]; }
};

test('unchanged view: the host stays known (same facts, new objects)', () => {
    const { t, line, chip } = known();
    t.view = clone(t.view);
    t.draw();
    assert.ok(!chip());
    t.enter(line);
    assert.equal(t.calls.length, 0);
});

for (const [what, change] of Object.entries(changes)) {
    test(`a change of ${what}: the chip returns and a scan is sent again`, () => {
        const { t, hostId, line, chip } = known();
        assert.ok(!chip());
        const next = clone(t.view);
        change(next, hostId);
        t.view = next;
        t.draw();
        assert.ok(chip(), t.chips().join(' | '));
        t.enter(line);
        assert.equal(t.calls.length, 1, t.lines().join('\n'));
    });
}
