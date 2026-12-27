// T4FIX item 2 (timing-04): a lodge member whose needsHome is their own bag stood south of it, feet below the bag's
// bottom, so the bag sat inside the drawn figure. A tap on the figure that landed on the bag's own pixels opened the
// bag's lock (and cost influence as "caught"). Each bag now names its east side (affordance.useFrom dx 1), so the
// owner stands beside it. This checks, for every member with a string needsHome naming a bag, that the standing
// figure's box (8 px path-grid cell of approachTarget's aim) misses the bag's drawn box.
// Walkability is not modelled: the first probe is the aim itself, and Hargreaves's tote sits on her desk, so her
// stand still needs the live check. Oduya's briefcase is a known exception (east is her phone, west the till slip).
// Run with: node test/js/lodge-bag-owner-stand.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';
import { approachTarget } from '../../public/break_escape/js/systems/npc-needs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);

const KNOWN_OPEN = new Set(['lodge_oduya_briefcase']);
const BAG_SPRITE = /^(bag\d+|briefcase\d+)$/;
// Opaque figure measured from the body centre (idle, all 8 facings): x -12..+11, y -57..-1
const FIG = { l: -12, r: 12, t: -57, b: 0 };
const snap = (v) => Math.floor(v / 8) * 8 + 4;
function pngSize(sprite) {
    const b = readFileSync(join(root, `public/break_escape/assets/objects/${sprite}.png`));
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const rooms = Array.isArray(sc.rooms) ? sc.rooms : Object.values(sc.rooms || {});
const pairs = [];
for (const room of rooms) {
    const objs = new Map((room.objects || []).map((o) => [o.id, o]));
    for (const npc of room.npcs || []) {
        if (typeof npc.needsHome !== 'string') continue;
        const bag = objs.get(npc.needsHome);
        if (bag && BAG_SPRITE.test(bag.sprite || '')) pairs.push({ npc: npc.id, bag });
    }
}

test('the lodge has the five bag homes the fix covers', () => {
    assert.deepEqual(pairs.map((p) => p.bag.id).sort(),
        ['lodge_hargreaves_tote', 'lodge_menon_bag', 'lodge_oduya_briefcase', 'lodge_quayle_handbag', 'lodge_wrona_duffel']);
});

for (const { npc, bag } of pairs) {
    test(`${npc} standing at ${bag.id} does not cover the bag${KNOWN_OPEN.has(bag.id) ? ' (known open, skipped)' : ''}`,
        { skip: KNOWN_OPEN.has(bag.id) }, () => {
            const { w, h } = pngSize(bag.sprite);
            const left = Math.round(bag.position.x * 32), top = Math.round(bag.position.y * 32);
            const rect = { left, right: left + w, top, bottom: top + h };
            assert.ok(!(bag.position.elevation > 0), 'a lifted bag gets no side stand');
            const aim = approachTarget(bag, rect, 0);
            assert.ok(aim, 'approachTarget gives a stand point');
            assert.equal(aim.side, 'east');
            const fx = snap(aim.x), fy = snap(aim.y);
            const fig = { left: fx + FIG.l, right: fx + FIG.r, top: fy + FIG.t, bottom: fy + FIG.b };
            const overlapX = Math.min(fig.right, rect.right) - Math.max(fig.left, rect.left);
            const overlapY = Math.min(fig.bottom, rect.bottom) - Math.max(fig.top, rect.top);
            assert.ok(overlapX <= 0 || overlapY <= 0,
                `figure [${fig.left},${fig.right})x[${fig.top},${fig.bottom}) covers bag [${rect.left},${rect.right})x[${rect.top},${rect.bottom})`);
        });
}

// T4FIX m1: Ravi parked a blocked coffee need for the default 4 minutes at the AV dock desk, refusing the dock. His
// defer is 1 minute (npc-needs.js _deferMs reads needsDeferMin per NPC).
test('ded_l_menon defers a blocked need for 1 minute, not the default 4', () => {
    const menon = rooms.flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_menon');
    assert.ok(menon, 'ded_l_menon is in a room');
    assert.equal(menon.needsDeferMin, 1);
});

// T4FIX forum minors (forumreuse-live REPORT m2-m4), checked on the rendered scenario
const mappingsOf = () => rooms.flatMap((rm) => rm.npcs || []).flatMap((n) => n.eventMappings || []);
const objectsOf = () => rooms.flatMap((rm) => rm.objects || []);

test('m2: each keylogger capture (a lodge_dock_* target) tells the player once with a plain hint, never after:held', () => {
    const maps = mappingsOf().filter((m) => /^lodge_dock_/.test(m.addCapture?.targetId || ''));
    assert.equal(maps.length, 2);
    for (const m of maps) {
        assert.equal(m.onceOnly, true);
        const hints = (m.actions || []).filter((a) => a.type === 'hint');
        assert.equal(hints.length, 1, m.addCapture.targetId);
        // "Catches" is the laptop app that holds the capture; the hint says whose login it is and where it works
        assert.match(hints[0].message, /Catches/);
        assert.match(hints[0].message, /recorded [A-Z][a-z]+( [A-Z][a-z]+)?'s sign-in/);
        assert.match(hints[0].message, /opens (his|her|their) [A-Za-z ]+.* in the [A-Za-z]+/);
        assert.ok(!hints[0].tone || hints[0].tone === 'warning');
        assert.notEqual(hints[0].after, 'held');
    }
});

test('m3: Oduya\'s mail relay step names both places that tick it', () => {
    const find = (v) => { if (!v || typeof v !== 'object') return null; if (v.id === 'oduya_mail_relay' && v.kind === 'log_read') return v;
        for (const c of Object.values(v)) { const f = find(c); if (f) return f; } return null; };
    const q = find(sc);
    assert.ok(q, 'oduya_mail_relay step');
    assert.match(q.label, /Mail relay panel/);
    assert.match(q.label, /office mailer log/);
});

test('m4: the door controller says it needs a signed-in session on the lodge network', () => {
    const o = objectsOf().find((x) => typeof x.observations === 'string' && x.observations.startsWith('A small box under the desk that runs the door cards.'));
    assert.ok(o, 'door controller object');
    assert.match(o.observations, /signed-in session on the lodge network/);
});
