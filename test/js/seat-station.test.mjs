// A tap on an away worker's seat uses their workstation (BL1 seat laptop): systems/seat-station.js,
// and the tap dispatch in core/game.js that sends it down the workstation's own path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = globalThis.window || {};
const { seatStation, createSeatTap, SEAT_TAP_FLAG } = await import('../../public/break_escape/js/systems/seat-station.js');

const here = dirname(fileURLToPath(import.meta.url));
const GAME = readFileSync(join(here, '../../public/break_escape/js/core/game.js'), 'utf8');

/** A room with Tomasz's chair and laptop, another desk's chair, and a world the test can change. */
function world({ flag = true, away = true, home = 'laptop_t', ownChair = 'chair_t', user = null, taken = false, seated = null } = {}) {
    const chairT = { objectId: 'chair_t', seat: true };
    const chairU = { objectId: 'chair_u', seat: true };
    const laptopT = { objectId: 'laptop_t', interactable: true,
        scenarioData: { id: 'laptop_t', owner: 'tomasz', workstation: true, ...(flag ? { [SEAT_TAP_FLAG]: true } : {}) } };
    const laptopU = { objectId: 'laptop_u', interactable: true,
        scenarioData: { id: 'laptop_u', owner: 'una', workstation: true } };
    const state = { away, home, ownChair, user, taken, seated };
    const io = {
        isSeat: (c) => !!c?.seat,
        seatTaken: () => state.taken,
        currentSeat: () => state.seated,
        chairKey: (c) => c.objectId,
        stations: () => [laptopT, laptopU].map(s => ({ sprite: s, data: s.scenarioData })),
        needsHome: (id) => (id === 'tomasz' ? state.home : id === 'una' ? 'laptop_u' : null),
        ownChair: (id) => (id === 'tomasz' ? state.ownChair : id === 'una' ? 'chair_u' : null),
        leftBy: (objId, npcId) => (npcId === 'tomasz' ? state.away : true),
        userOf: () => state.user,
        usable: (s) => s?.interactable !== false
    };
    return { chairT, chairU, laptopT, laptopU, state, io };
}

test('the owner away: a tap on his seat is a tap on his flagged laptop', () => {
    const w = world();
    assert.equal(seatStation(w.chairT, w.io), w.laptopT);
});

test('an unflagged desk keeps the seat tap, even with its owner away', () => {
    const w = world();
    assert.equal(seatStation(w.chairU, w.io), null, 'una is away but her laptop has no flag');
    const off = world({ flag: false });
    assert.equal(seatStation(off.chairT, off.io), null);
});

test('owner back, someone sitting there, or someone using the laptop: today\'s seat tap', () => {
    assert.equal(seatStation(world({ away: false }).chairT, world({ away: false }).io), null, 'owner back');
    const taken = world({ taken: true });
    assert.equal(seatStation(taken.chairT, taken.io), null, 'an NPC sits on it');
    const mine = world();
    mine.state.seated = mine.chairT;
    assert.equal(seatStation(mine.chairT, mine.io), null, 'the player sits on it');
    const used = world({ user: 'priya' });
    assert.equal(seatStation(used.chairT, used.io), null, 'a colleague is using the laptop');
});

test('the seat must be the owner\'s own chair at this workstation', () => {
    const other = world({ ownChair: 'chair_x' });
    assert.equal(seatStation(other.chairT, other.io), null, 'he first sat on another chair');
    const none = world({ ownChair: null });
    assert.equal(seatStation(none.chairT, none.io), null, 'he has never sat');
    const elsewhere = world({ home: 'desk_somewhere_else' });
    assert.equal(seatStation(elsewhere.chairT, elsewhere.io), null, 'his post is not this laptop');
});

test('a laptop that cannot be used (not interactable) keeps the seat tap', () => {
    const w = world();
    w.laptopT.interactable = false;
    assert.equal(seatStation(w.chairT, w.io), null);
});

test('not a seat: no redirect', () => {
    const w = world();
    assert.equal(seatStation(w.laptopT, w.io), null);
    assert.equal(seatStation(null, w.io), null);
});

test('createSeatTap: laptop, then a second tap on the same seat sits, then the laptop again', () => {
    const w = world();
    const tap = createSeatTap(w.io);
    assert.equal(tap.target(w.chairT), w.laptopT);
    assert.equal(tap.target(w.chairT), w.chairT, 'tap again to sit');
    assert.equal(tap.target(w.chairT), w.laptopT);
});

test('createSeatTap: a tap on another object in between starts again', () => {
    const w = world();
    const tap = createSeatTap(w.io);
    assert.equal(tap.target(w.chairT), w.laptopT);
    assert.equal(tap.target(w.laptopU), w.laptopU);
    assert.equal(tap.target(w.chairT), w.laptopT);
    tap.forget();
    assert.equal(tap.target(w.chairT), w.laptopT, 'after forget the next seat tap is a first tap again');
});

test('createSeatTap: owner back between the taps is today\'s seat tap, and the next leave starts again', () => {
    const w = world();
    const tap = createSeatTap(w.io);
    assert.equal(tap.target(w.chairT), w.laptopT);
    w.state.away = false;
    assert.equal(tap.target(w.chairT), w.chairT);
    w.state.away = true;
    assert.equal(tap.target(w.chairT), w.laptopT);
});

test('game.js: the tap loop and the single near pick send the seat through the seat rule', () => {
    assert.match(GAME, /import \{ createSeatTap \} from '\.\.\/systems\/seat-station\.js'/);
    // The far and near object loop maps the tapped seat before the reach test, so the laptop's reach decides
    assert.match(GAME, /const use = seatTap\.target\(obj\);\s*\n\s*if \(isObjectInInteractionRange\(use\)\)/);
    // The one near pick (no menu) of a seat goes through it too; a menu pick ("Sit: ...") does not
    assert.match(GAME, /onTap: seat \? \(\) => useObjectInReachOrWalk\(seatTap\.target\(obj\)\) : null/);
    assert.match(GAME, /const one = nearbyInteractables\[0\];\s*\n\s*if \(!one\.onTap\) seatTap\.forget\(\);[^\n]*\n\s*\(one\.onTap \|\| one\.onSelect\)\(\);/);
    // The live io finds the workstations in the chair's own room, keyed on the seat as seating.js keys _ownChairId
    assert.match(GAME, /ownChair: \(id\) => window\.npcBehaviorManager\?\.getBehavior\?\.\(id\)\?\._ownChairId/);
});
