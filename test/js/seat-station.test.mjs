// A tap on an away worker's seat uses their workstation (BL1 seat laptop): systems/seat-station.js,
// and the tap dispatch in core/game.js that sends it down the workstation's own path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = globalThis.window || {};
const { seatStation, createSeatTap, postSeatKey, SEAT_TAP_FLAG, POST_SEAT_PX, WALK_SEAT_PX } = await import('../../public/break_escape/js/systems/seat-station.js');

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
        postChair: (id, data) => (id === 'tomasz' && data.id === 'laptop_t' ? state.ownChair : id === 'una' ? 'chair_u' : null),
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
    assert.equal(seatStation(other.chairT, other.io), null, 'the chair at his post is another one');
    const none = world({ ownChair: null });
    assert.equal(seatStation(none.chairT, none.io), null, 'no chair at his post (or no post found): today\'s tap, no error');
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

const tapper = (io) => { const t = createSeatTap(io); return { on: (obj) => { t.newTap(); return t.target(obj); }, floor: () => t.newTap() }; };

test('createSeatTap: laptop, then a second tap on the same seat sits, then the laptop again', () => {
    const w = world();
    const tap = tapper(w.io);
    assert.equal(tap.on(w.chairT), w.laptopT);
    assert.equal(tap.on(w.chairT), w.chairT, 'tap again to sit');
    assert.equal(tap.on(w.chairT), w.laptopT);
});

test('createSeatTap: any other tap in between, on an object or the floor, starts again', () => {
    const w = world();
    const tap = tapper(w.io);
    assert.equal(tap.on(w.chairT), w.laptopT);
    assert.equal(tap.on(w.laptopU), w.laptopU);
    assert.equal(tap.on(w.chairT), w.laptopT);
    tap.floor();
    assert.equal(tap.on(w.chairT), w.laptopT, 'after a walk the next seat tap is a first tap again');
});

test('createSeatTap: owner back between the taps is today\'s seat tap, and the next leave starts again', () => {
    const w = world();
    const tap = tapper(w.io);
    assert.equal(tap.on(w.chairT), w.laptopT);
    w.state.away = false;
    assert.equal(tap.on(w.chairT), w.chairT);
    w.state.away = true;
    assert.equal(tap.on(w.chairT), w.laptopT);
});

test('game.js: the tap loop and the single near pick send the seat through the seat rule', () => {
    assert.match(GAME, /import \{ createSeatTap, postSeatKey \} from '\.\.\/systems\/seat-station\.js'/);
    // The far and near object loop maps the tapped seat before the reach test, so the laptop's reach decides
    assert.match(GAME, /const use = seatTap\.target\(obj\);\s*\n\s*if \(isObjectInInteractionRange\(use\)\)/);
    // Every world tap is announced before anything handles it
    assert.match(GAME, /if \(swallowWorldPressAfterClose\(\)\) [^\n]*\n\s*seatTap\.newTap\(\);/);
    // The one near pick (no menu) of a seat goes through it too; a menu pick ("Sit: ...") does not
    assert.match(GAME, /onTap: seat \? \(\) => useObjectInReachOrWalk\(seatTap\.target\(obj\)\) : null/);
    // (only a person standing beside a tapped body is passed over first: tapYieldsToBody)
    assert.match(GAME, /const one = nearbyInteractables\[0\];\s*\n(?:\s*\/\/[^\n]*\n)*\s*if \(!\(one\.kind === 'npc' && tapYieldsToBody\([^\n]*\n\s*\(one\.onTap \|\| one\.onSelect\)\(\);/);
    // The live io finds the seat at the owner's post from the post itself (needs home, else the approach cell);
    // _ownChairId is only a hint, as it is unset when the player comes in while the owner is away
    assert.match(GAME, /postChair: \(id, data, chair\) => postSeatKey\(\{ post: ownerPost\(id, data\.id\), seats: seatRoomSeats\(chair\)/);
    assert.match(GAME, /function ownerPost\(npcId, stationId\) \{[\s\S]*?states\?\.get\?\.\(npcId\)\?\.home[\s\S]*?approachCell/);
});

// m06's desk (room_hce_trading.json): Tomasz's post at (99,141); his chair's foot (91.5,150); the next chair
// along the desk (59.5,150), whose own post is Una's at (67,141)
const POST = { x: 99, y: 141 };
const SEATS = [{ key: 'chair_t', foot: { x: 91.5, y: 150 } }, { key: 'chair_u', foot: { x: 59.5, y: 150 } },
    { key: 'chair_far', foot: { x: 99, y: 238 } }];
test('postSeatKey: the seat nearest the post, with no seat history (player came in while he was away)', () => {
    assert.equal(postSeatKey({ post: POST, seats: SEATS }), 'chair_t');
    assert.equal(postSeatKey({ post: POST, seats: SEATS.filter(s => s.key !== 'chair_t') }), 'chair_u', 'next chair is 40 px off: still within POST_SEAT_PX');
    assert.equal(postSeatKey({ post: POST, seats: SEATS.filter(s => s.key !== 'chair_t'), others: [{ x: 67, y: 141 }] }), null,
        'a chair nearer a colleague\'s post is theirs');
    assert.equal(postSeatKey({ post: POST, seats: [SEATS[2]] }), null, `a chair over ${POST_SEAT_PX} px off is no one's post seat`);
});
test('postSeatKey: a chair the owner sat on counts to WALK_SEAT_PX, and never a colleague\'s', () => {
    const walkTo = { key: 'chair_exec', foot: { x: 99 + 85, y: 141 } };   // a fixed chair 85 px off, as Siobhan's
    assert.equal(postSeatKey({ post: POST, seats: [...SEATS, walkTo], sat: 'chair_exec' }), 'chair_exec');
    assert.equal(postSeatKey({ post: POST, seats: SEATS, sat: 'chair_far' }), 'chair_t', `97 px is past WALK_SEAT_PX (${WALK_SEAT_PX}): the post's own seat`);
    assert.equal(postSeatKey({ post: POST, seats: SEATS, sat: 'chair_u', others: [{ x: 67, y: 141 }] }), 'chair_t', 'his first sit on Una\'s chair is not his seat');
    assert.equal(postSeatKey({ post: null, seats: SEATS, sat: 'chair_t' }), null, 'no post: no seat, today\'s tap');
});

// ── validator: seatTapUses is accepted, and a flag that can never work is reported ──
const { rubySync } = await import('./helpers/ruby-preload.mjs');
const ruby = rubySync(['--version']);
const NEEDS_RB = process.env.SEAT_TAP_NEEDS_RB || join(here, '../../scripts/validate_npc_needs.rb');
test('validator: seatTapUses warns when it can never work, and is quiet on a desk where it can', { skip: ruby.status !== 0 && 'ruby not found' }, () => {
    const check = (scenario) => {
        const script = `require ${JSON.stringify(NEEDS_RB)}
          puts JSON.generate(ValidateNpcNeeds.check(JSON.parse(STDIN.read)))`;
        const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
        assert.equal(r.status, 0, r.stderr);
        return JSON.parse(r.stdout.trim().split('\n').pop()).filter(s => /seatTapUses/.test(s));
    };
    const tom = (extra = {}) => ({ id: 'tom', needsHome: 'tom_pc', needs: { caffeine: { decayPerMin: 1, urgentAt: 40 } }, ...extra });
    const pc = (extra = {}) => ({ id: 'tom_pc', type: 'pc', name: 'PC', workstation: true, owner: 'tom', seatTapUses: true, ...extra });
    const scen = (obj, npc = tom()) => ({ rooms: { office: { type: 'room_office', objects: [obj], npcs: [npc] } } });
    assert.deepEqual(check(scen(pc())), [], 'a desk where it works: no word');
    assert.deepEqual(check(scen(pc({ seatTapUses: false }))), []);
    const one = (obj, npc, re) => {
        const out = check(scen(obj, npc));
        assert.equal(out.length, 1, JSON.stringify(out));
        assert.match(out[0], re);
    };
    one(pc({ seatTapUses: 'yes' }), undefined, /ERROR.*true or false/);
    one(pc({ workstation: undefined }), undefined, /WARNING.*never applies.*not a workstation/);
    one(pc({ takeable: true }), undefined, /never applies.*takeable/);
    one(pc({ owner: undefined }), undefined, /never applies.*needs an owner/);
    one(pc({ owner: 'ghost' }), undefined, /never applies.*'ghost' is not an NPC/);
    one(pc(), tom({ needs: undefined }), /never applies.*no needs/);
    one(pc(), tom({ needsHome: 'other_pc' }), /never applies.*needsHome is not 'tom_pc'/);
    one(pc(), tom({ seated: false }), /never applies.*seated: false/);
});
