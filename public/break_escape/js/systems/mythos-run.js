/**
 * THE ASSISTANT FROM THE ROOM: settings, reach and opening the console at a machine
 * =================================================================================
 *
 * What a cast in the room needs from the network side (the room's own code draws the button,
 * the outline, the walk and the signal). Three calls:
 *
 *   mythosConfig()                 null when the mission has no `networkView.assistant`, else
 *                                  { name, cry, tokens, more? } (tokens: left now; more: that tokens can be had)
 *   mythosReach(hostId)            Promise of { ok: true, footholdId, price } (`taken: true` for a machine
 *                                  with nothing more to gain, as the glow; add `unseen: true` when the
 *                                  machine is not seen yet on a network the player holds and can
 *                                  sweep; `price` is hail-runner.js runPrice, null when the run would
 *                                  cost nothing), or { ok: false, reason: 'no_route' | 'no_tokens' | 'slow' }
 *                                  ('slow': no answer in time, so nothing is known yet).
 *                                  Spends nothing; reads each held link's view (GET /network).
 *                                  A refusal for a machine seen only on a network that is down says
 *                                  which (`network`: its name as the player's view shows it), unless
 *                                  a link has not answered or has a network still to sweep.
 *   mythosFetch()                  fetches the view of each held link that has none yet, or lacks only an attack (for the glow)
 *   mythosGlance(hostId)           'reach' | 'taken' | 'maybe' | 'none', at once, from the views
 *                                  already fetched: what the room's outline shows (no request).
 *   mythosAsk({ machine, price, unseen }) Promise of true to go on: asks once what the run can cost
 *                                  (the reach's `price`) through the game's yes/no; false on a no.
 *                                  `unseen` (the reach's) asks in the words for a machine not on the map yet.
 *   mythosOpen({ hostId, footholdId })  opens the network view in the full console at that machine
 *                                  and starts the run; resolves true once the view is open. The
 *                                  player's saved choice of view is not changed.
 *
 * hostId is the room object's `networkHost`, else its own id for a sign-in PC. Everything the
 * assistant says is a fixed line (minigames/network-view/mythos.js MYTHOS_LINES).
 */

import { assistantSettings, canStart, largestCost, MYTHOS_LINES, assistantUses, fillLine, personQuestion, PEOPLE_COSTS, withTopUps, tokensText, pronounWords } from '../minigames/network-view/mythos.js';
import { resolveAccounts, visibleContacts } from '../minigames/mail-client/mail-data.js';
import { assistantWallet, assistantStamp, queueCast, owesLooking, seenMachine, runPrice, askPrice, withHeld, listensNothing } from '../minigames/network-view/hail-runner.js';
import { mythosOffer } from '../minigames/network-view/network-view-map.js';
import { listSites, profileBlocks, worthReading } from '../minigames/osint-browser/osint-model.js';

const win = () => (typeof window !== 'undefined' ? window : {});
const settings = () => assistantSettings(win().gameScenario?.networkView?.assistant);

/** The mission's assistant, or null: `{ name, cry, tokens }` with the tokens left now. */
export function mythosConfig() {
    const s = settings();
    if (!s) return null;
    return { name: s.name, cry: s.cry, tokens: assistantWallet(s).left(), ...(s.topUps ? { more: MYTHOS_LINES.topUps } : {}) };
}

// The mission's starting number: the player's role's, else the declared global's, else the
// assistant's own. The bar is that long, or longer while the player holds more
/** The player's role, from the player_role global (never by its name). */
function playerRole() {
    const scenario = win().gameScenario;
    const roleId = win().gameState?.globalVariables?.player_role;
    return (Array.isArray(scenario?.playerRoles) ? scenario.playerRoles : []).find(r => r?.id === roleId) || null;
}

export function startCount(s, left) {
    const scenario = win().gameScenario;
    const name = s.tokensGlobal;
    const role = playerRole();
    const set = name ? role?.startGlobals?.[name] ?? scenario?.globalVariables?.[name] : null;
    return Math.max(Number.isFinite(set) && (set > 0 || (set === 0 && s.people === true)) ? set : s.tokens, left);
}

/** What the token bar draws, or null: `{ name, left, start, perJob }` (a typical job is two attacks). */
export function mythosMeter() {
    const s = settings();
    if (!s) return null;
    const left = assistantWallet(s).left();
    return { name: s.name, left, start: startCount(s, left), perJob: largestCost(2) };
}

/** The rows a link's view reaches: its own hosts and every further network that is not down. */
function viewRows(view) {
    const rows = Array.isArray(view?.hosts) ? [...view.hosts] : [];
    for (const b of Array.isArray(view?.networks) ? view.networks : []) {
        if (b && b.route !== 'down' && Array.isArray(b.hosts)) rows.push(...b.hosts);
    }
    return rows.filter(r => r && typeof r === 'object');
}

/** A network on this view the player could sweep (up, and not swept yet). */
const canSweep = (view) => (Array.isArray(view?.networks) ? view.networks : [])
    .some(b => b && b.route !== 'down' && b.swept === false);

/**
 * The name of the network, down from this view, that shows this machine, or null. Only a network the
 * player's view draws is named, so a refusal never names one they have not found.
 */
function downNetwork(view, hostId) {
    const b = (Array.isArray(view?.networks) ? view.networks : [])
        .find(n => n && n.route === 'down' && Array.isArray(n.hosts) && n.hosts.some(r => r?.id === hostId));
    return typeof b?.name === 'string' && b.name ? b.name : null;
}

/**
 * What the room's outline shows for a machine, from the views already fetched (no request, so it can
 * be asked every tick and follows the links as the views are refetched):
 *   'reach'  seen on a network a held link reaches, with something for Mythos to do
 *   'taken'  seen there, and nothing left for Mythos (hail-runner.js whatLeft, through mythosOffer)
 *   'maybe'  not seen, but a held link has a network still to sweep
 *   'none'   no held link reaches it, or it is not seen and a held link has no view fetched yet
 * The tap still asks the server (mythosReach), so a stale view never costs anything. Each view's
 * answer is kept (glanceIn) until that view is replaced or the assistant's paid, got or looked marks change.
 */
export function mythosGlance(hostId) {
    const s = settings();
    const links = win().networkLinks;
    if (!s || typeof hostId !== 'string' || !hostId || typeof links?.list !== 'function') return 'none';
    let maybe = false;
    let unknown = false;
    for (const f of links.list()) {
        const view = typeof links.lastView === 'function' ? links.lastView(f.id) : null;
        if (!view) { unknown = true; continue; }
        const seen = glanceIn(s, view, hostId);
        if (seen) return seen;
        if (canSweep(view)) maybe = true;
    }
    return maybe && !unknown ? 'maybe' : 'none';
}

let fetching = null;
/** A machine held on this view has a found mistake and no attack for it: a card picked up since changes that. */
function wantsAttack(s, view) {
    return viewRows(view).some(r => r.session && mythosOffer(s, view, r, seenMachine(view, r.id)).noAttack === true);
}

/**
 * Fetch the view of each held link that has none yet, once (the tap's own fetch), and again one where only
 * an attack is missing (wantsAttack), so the glow follows a card picked up. A failure leaves what was there.
 */
export function mythosFetch() {
    mailbox();
    const links = win().networkLinks;
    const s = settings();
    if (!s || typeof links?.list !== 'function' || typeof links.view !== 'function') return Promise.resolve();
    const missing = links.list().filter(f => {
        const view = links.lastView?.(f.id);
        return !view || wantsAttack(s, view);
    });
    if (!missing.length) return Promise.resolve();
    fetching ??= (async () => {
        try {
            await links.sync?.();
            await Promise.all(missing.map(f => links.view(f.id, { sync: false })));
        } catch (e) {
            console.warn('[mythos] view fetch failed', e);
        } finally {
            fetching = null;
        }
    })();
    return fetching;
}

// Per view object: { stamp, hosts: Map(hostId -> 'reach' | 'taken' | null) }, dropped with the view
const GLANCES = new WeakMap();

/** 'reach' or 'taken' for a machine this view shows (mythosOffer), null when it does not show it. */
function glanceIn(s, view, hostId) {
    const stamp = `${assistantStamp()}\n${s.name}`;
    let kept = GLANCES.get(view);
    if (!kept || kept.stamp !== stamp) { kept = { stamp, hosts: new Map() }; GLANCES.set(view, kept); }
    if (!kept.hosts.has(hostId)) {
        const row = viewRows(view).find(r => r.id === hostId);
        kept.hosts.set(hostId, row ? (mythosOffer(s, view, row, seenMachine(view, hostId)).offer ? 'reach' : 'taken') : null);
    }
    return kept.hosts.get(hostId);
}

/**
 * Whether a held machine has a step up to admin on offer, from the views already fetched: the room's
 * cast then goes ahead where it would say "already in". 'noAttack' (not true) where a mistake the
 * player found there has no attack held for it: the cast says that instead of "already in". 'needsTest'
 * (not true) on a PC held as an ordinary user with no tested mistake, whether or not it has one.
 */
export function mythosStepUp(hostId) {
    const s = settings();
    const links = win().networkLinks;
    if (!s || typeof hostId !== 'string' || !hostId || typeof links?.list !== 'function' || typeof links.lastView !== 'function') return false;
    let none = false;
    let test = false;
    const on = links.list().some(f => {
        const view = links.lastView(f.id);
        const row = view ? viewRows(view).find(r => r.id === hostId) : null;
        if (!row?.session) return false;
        const offer = mythosOffer(s, view, row, seenMachine(view, hostId));
        if (offer.noAttack) none = true;
        if (offer.needsTest) test = true;
        return offer.offer;
    });
    return on || (none ? 'noAttack' : test ? 'needsTest' : false);
}

/** The design's limit on working out the reach: after this the cast says there was no answer yet. */
export const REACH_LIMIT_MS = 1500;

/** Whether the player can reach this machine through a link they hold. Spends nothing. */
export async function mythosReach(hostId) {
    const s = settings();
    const links = win().networkLinks;
    if (!s || typeof hostId !== 'string' || !hostId || typeof links?.list !== 'function' || typeof links.view !== 'function') {
        return { ok: false, reason: 'no_route' };
    }
    const enough = (row, view = null) => canStart(assistantWallet(s).left(), { looking: owesLooking(s, hostId, row, view) });
    // The refusal says what is left and what beginning on this machine takes
    const tooFew = (row, view = null) => ({ ok: false, reason: 'no_tokens', left: assistantWallet(s).left(), need: largestCost(1, { started: !owesLooking(s, hostId, row, view) }) });
    let timer = null;
    const LATE = Symbol('late');
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(LATE), links.reachLimitMs ?? REACH_LIMIT_MS); });
    const within = (p) => Promise.race([Promise.resolve(p).catch(() => null), late]);
    let answers;
    let synced;
    try {
        // One sync for them all, then every link's view together
        synced = await within(links.sync?.());
        const held = links.list();
        answers = await Promise.all(held.map(async f => ({ id: f.id, answer: await within(links.view(f.id, { sync: false })) })));
    } finally {
        clearTimeout(timer);
    }
    const unseen = [];
    const slow = [];
    let downAt = null;
    for (const { id, answer } of answers) {
        if (answer === LATE) slow.push(id);
        if (!answer?.ok) continue;
        const row = viewRows(answer.view).find(r => r.id === hostId);
        if (row) {
            const seen = seenMachine(answer.view, hostId);
            const offer = mythosOffer(s, answer.view, row, seen);
            // A machine already broken into, with no step up on offer, opens as usual and costs nothing
            if (row.session && !offer.offer) return { ok: true, footholdId: id, session: true, ...(offer.noAttack ? { noAttack: true } : {}), ...(offer.needsTest ? { needsTest: true } : {}) };
            // Nothing left (the glow's own rule, mythosOffer): nothing to buy, and nothing opens
            if (!offer.offer) return { ok: true, footholdId: id, taken: true, price: null, ...(listensNothing(seen.row) ? { empty: true } : {}), ...(typeof offer.waits === 'string' ? { waits: offer.waits } : {}) };
            return enough(row, answer.view) ? { ok: true, footholdId: id, price: withHeld(runPrice(s, seen.view, seen.row, hostId), answer.view) } : tooFew(row, answer.view);
        }
        if (canSweep(answer.view)) unseen.push(id);
        downAt ??= downNetwork(answer.view, hostId);
    }
    if (!unseen.length) {
        if (slow.length || synced === LATE) return { ok: false, reason: 'slow' };
        return { ok: false, reason: 'no_route', ...(downAt ? { network: downAt } : {}) };
    }
    // The attacks held are the player's, the same on every link: any link's view counts them
    const heldView = answers.find(a => a.answer?.ok)?.answer.view ?? null;
    // A link that has not answered may still hold it: the run goes on to it after the others
    const [footholdId, ...others] = [...unseen, ...slow];
    // A machine drawn on a down network is on the map: it is not asked about as one that is not
    return enough(null) ? { ok: true, footholdId, ...(downAt ? {} : { unseen: true }), price: withHeld(runPrice(s, null, null, hostId), heldView), ...(others.length ? { others } : {}) } : tooFew(null);
}

/** Ask once what a run can cost: `price` from mythosReach. Sends and spends nothing. */
export function mythosAsk({ machine, price, unseen = false } = {}) {
    return askPrice(settings(), { machine, price, unseen, w: win() });
}

/**
 * Open the network view in the full console at this machine, and start the run there. `cap` is the
 * most the player agreed to spend (the asked price's figure): the run stops before going past it.
 */
export async function mythosOpen({ hostId, footholdId, others = [], cap = null } = {}) {
    const links = win().networkLinks;
    if (!settings() || typeof hostId !== 'string' || !hostId || typeof footholdId !== 'string' || !footholdId) return false;
    if (typeof links?.open !== 'function' || !links.get?.(footholdId)) return false;
    queueCast({ footholdId, hostId, others, ...(Number.isFinite(cap) ? { cap } : {}) });
    links.open(footholdId);
    // A view that did not open leaves no cast waiting for the next one
    queueCast(null);
    const open = win().MinigameFramework?.currentMinigame;
    return !!open && open.footholdId === footholdId;
}

// ---- Mythos at a person (where the mission sets `assistant.people`) ----
//
//   mythosUses()                 null when people is off (every cast is today's), else what the
//                                player's role may cast at: ['machines'?, 'people'?]
//   mythosPersonGlance(npcId)    null, or { mail, quiet? } for someone whose feed the player can have read
//                                (`quiet`: no mail contact and nothing new to read, so no glow)
//                                (an OSINT profile names them); `mail`: the player has a mail contact
//   mythosPersonLine(key, vars)  a MYTHOS_LINES line about a person, filled in
//   mythosPersonReach(npcId)     Promise of { ok: true, run } or { ok: false, reason, text }: the free
//                                refusals, in order: locked out, no computer, tokens
//   mythosPersonAsk(reach)       Promise of true to go on (personQuestion through the game's yes/no)
//   mythosPersonOpen(run)        loads mythos-people.js and runs runOnPerson(run)
// Nothing here reads how a person would take an email: every refusal is the same for anyone.

/** Lines of the run at a person that MYTHOS_LINES has no entry for. */
export const PERSON_RUN_LINES = Object.freeze({
    fewTokens: 'Not enough {name} tokens for this: {left} left, {need} needed. You can still work on {them} yourself.',
    lockedOut: '{person} will not read your mail right now.',
    alreadyLanded: 'Your email has already worked on {person}. Nothing sent, nothing spent.',
    replyPending: "Your email to {person} is sent and the reply isn't in yet. Nothing more sent, nothing spent.",
    nothingNew: 'Nothing new to read about {person}. Nothing spent.'
});

const globals = () => win().gameState?.globalVariables || {};
const social = () => win().gameScenario?.social || {};
const listOf = (v) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);

/** The role's uses, or null when the mission does not cast at people. */
export function mythosUses() {
    const s = settings();
    if (!s || s.people !== true) return null;
    return assistantUses(s, playerRole());
}

/** The feed profile that names this NPC, with its site's id, or null. */
function profileOf(npcId) {
    for (const site of listOf(social().osint?.sites)) {
        const profile = listOf(site.profiles).find(p => p.npc === npcId);
        if (profile) return { profile, siteId: site.id };
    }
    return null;
}

/** The player's mail contact for this person (shown in the mail program now), or null. */
function contactOf(personId) {
    if (typeof personId !== 'string' || !personId) return null;
    const g = globals();
    return listOf(social().mailClient?.contacts).find(c => c.person === personId && !(c.revealedBy && g[c.revealedBy] !== true)) || null;
}

function personName(npcId, found) {
    const personId = found?.profile?.person;
    const p = listOf(social().people).find(x => x.id === personId);
    const name = [p?.forms?.full, p?.name, found?.profile?.name].find(n => typeof n === 'string' && n.trim());
    if (name) return name.trim();
    const npc = Object.values(win().rooms || {}).flatMap(r => (Array.isArray(r?.npcSprites) ? r.npcSprites : [])).find(n => n?.npcId === npcId);
    return (typeof npc?.displayName === 'string' && npc.displayName) || 'them';
}

/**
 * Would a run find anything to read on this person's feed (the rule readFeed goes by)? Free, and the browser
 * stays shut. Unsure (it cannot be worked out) is yes.
 */
function somethingToRead(person, siteIds = null) {
    try {
        const s = social();
        const g = globals();
        const sites = listSites(s.osint || {}, { siteIds, profile: s.osint?.profile || null });
        return profileBlocks(sites, person, g, win().socialFeed).some(b => worthReading(b, g, s));
    } catch (e) {
        console.warn('[mythos] feed check failed', e);
        return true;
    }
}

// The glow asks every tick: one answer per person is kept for about a second, per mission
const GLANCE_MS = 1000;
const GLANCED = new WeakMap();
function quietFor(person) {
    const key = social();
    let seen = GLANCED.get(key);
    if (!seen) GLANCED.set(key, seen = new Map());
    const was = seen.get(person);
    const now = Date.now();
    if (was && now - was.at < GLANCE_MS) return was.quiet;
    const quiet = !somethingToRead(person);
    seen.set(person, { at: now, quiet });
    return quiet;
}

export function mythosPersonGlance(npcId) {
    const s = settings();
    if (!s || s.people !== true || typeof npcId !== 'string' || !npcId) return null;
    const found = profileOf(npcId);
    if (!found) return null;
    const mail = !!contactOf(found.profile.person);
    // Somebody with a mail address glows as ever, so the glow says nothing of who can be won
    return !mail && quietFor(found.profile.person) ? { mail, quiet: true } : { mail };
}

export function mythosPersonLine(key, vars = {}) {
    const s = settings();
    if (!s) return '';
    const { npcId, ...rest } = vars;
    const found = typeof npcId === 'string' ? profileOf(npcId) : null;
    const person = typeof npcId === 'string' ? personName(npcId, found) : rest.person;
    // The person's authored pronouns, else "them"
    const P = pronounWords(listOf(social().people).find(x => x.id === found?.profile?.person)?.pronouns);
    const all = { name: s.name, person, them: P.them, their: P.their, ...rest };
    if (PERSON_RUN_LINES[key]) {
        return PERSON_RUN_LINES[key].replace(/\{(\w+)\}/g, (_, k) => (all[k] === undefined || all[k] === null ? '' : String(all[k])));
    }
    return fillLine(key, all);
}

// The laptops the player carries, unlocked, with their apps
const heldLaptops = () => listOf(win().inventory?.items).map(it => it?.scenarioData)
    .filter(d => d?.laptopDesktop === true && d.locked !== true);
const appsOf = (laptop) => listOf(laptop.contents).filter(a => a.laptopApp && typeof a.laptopApp === 'object');
const siteShown = (siteIds, siteId) => !Array.isArray(siteIds) || !siteIds.length || siteIds.includes(siteId);
const asSprite = (app) => ({ scenarioData: app, name: app?.type, objectId: `laptop_app_${app?.id || 'x'}` });
const roomObjects = () => Object.values(win().rooms?.[win().currentPlayerRoom]?.objects || {});

/** Device accountIds that give an account now, from which this contact can be written to. */
function mailUsable(accountIds, contact) {
    if (!Array.isArray(accountIds) || !accountIds.length) return false;
    const config = social().mailClient;
    const g = globals();
    return resolveAccounts(config, accountIds, g).some(a => visibleContacts(config, a.id, g).includes(contact));
}

/** Where the feed and the mail open from: the same laptop for both where it can, else the room's. */
function computersFor(siteId, contact) {
    let feed = null;
    let mail = null;
    for (const laptop of heldLaptops()) {
        const apps = appsOf(laptop);
        const f = apps.find(a => a.laptopApp.kind === 'osint-browser' && siteShown(a.minigameData?.siteIds, siteId));
        const m = contact ? apps.find(a => a.laptopApp.kind === 'mail' && mailUsable(a.minigameData?.accountIds, contact)) : null;
        if (f && (m || !contact)) return { feed: asSprite(f), mail: m ? asSprite(m) : null };
        if (f) feed ??= asSprite(f);
        if (m) mail ??= asSprite(m);
    }
    const objects = roomObjects().filter(o => o && o.active !== false && o.scenarioData);
    feed ??= objects.find(o => o.scenarioData.type === 'osint-workstation' && siteShown(o.scenarioData.minigameData?.siteIds, siteId)) || null;
    if (contact) mail ??= objects.find(o => o.scenarioData.type === 'mail_terminal' && mailUsable(o.scenarioData.minigameData?.accountIds, contact)) || null;
    return { feed, mail };
}

// An ink reply still not delivered this long past its due time (its story never loaded) is not waited for
const INK_GIVE_UP_MS = 120000;

/**
 * Where an email to this target stands in this game, by Mythos or by hand, read from what the player can see:
 * 'landed' once it has truly worked (the landing global the reply writes; with none, a send the page shows as
 * landed whose reply is in), 'waiting' while a send's reply isn't in yet (the same whatever the judge thought),
 * else 'open', a reply that said no included. `sentMark`: Mythos marked a send of its own that no record shows
 * yet (a reload straight after Send), counted as waiting.
 */
export function personMailStatus(target, { sentMark = false } = {}) {
    if (!target || typeof target.id !== 'string' || !target.id) return 'open';
    const w = win();
    const states = [w.mailScheduler?.state, w.mailState].filter(x => x && typeof x === 'object');
    const sends = [];
    const jobIds = new Set();
    const givenUp = new Set();
    const queue = w.mailScheduler;
    const stuck = (j) => j.kind === 'ink' && queue?._due?.has(j.jobId) && queue.now() - queue._due.get(j.jobId) > INK_GIVE_UP_MS;
    for (const st of states) {
        for (const box of Object.values(st.mailboxes && typeof st.mailboxes === 'object' ? st.mailboxes : {})) {
            // A call-away ask (call-away.js) moves them off their desk; it says nothing about winning them
            for (const m of listOf(box?.messages)) {
                if (m.targetId === target.id && typeof m.id === 'string'
                    && social().templates?.[m.templates?.ask]?.callAway !== true) sends.push(m);
            }
        }
        for (const j of listOf(st.jobs)) if (typeof j.msgId === 'string') (stuck(j) ? givenUp : jobIds).add(j.msgId);
    }
    const want = target.outcome?.setGlobal;
    const g = globals();
    const keys = want && typeof want === 'object' && !Array.isArray(want) ? Object.keys(want) : [];
    const hasGlobal = (typeof want === 'string' && want) || keys.length > 0;
    if (typeof want === 'string' && want && g[want] === true) return 'landed';
    if (keys.length && keys.every(k => g[k] === want[k])) return 'landed';
    if (sends.some(m => jobIds.has(m.id))) return 'waiting';
    if (!hasGlobal && sends.some(m => m.landed === true && !givenUp.has(m.id))) return 'landed';
    if (sentMark && !sends.length) return 'waiting';
    return 'open';
}

/** True for a person no email alone can win: the server's own check, or a page, has to do part of it. */
export const needsMoreThanWords = (target) => target?.serverJudge === true || !!target?.expectedLink
    || (Array.isArray(target?.requiredFactors) && target.requiredFactors.includes('linkCredible'));

/** True for a contact who can only be answered with the replies they offer. */
export async function onlyInk(contact) {
    try { return (await import('./mail-ink.js')).contactMode(contact, globals()) === 'ink'; } catch (e) { return false; }
}

export async function mythosPersonReach(npcId) {
    const s = settings();
    const found = typeof npcId === 'string' ? profileOf(npcId) : null;
    if (!s || s.people !== true || !found) return { ok: false, reason: 'not_person', text: mythosPersonLine('notPerson') };
    const name = personName(npcId, found);
    const say = (reason, key, vars = {}) => ({ ok: false, reason, text: mythosPersonLine(key, { npcId, ...vars }) });
    const contact = contactOf(found.profile.person);
    const targetId = typeof contact?.targetId === 'string' && contact.targetId ? contact.targetId : null;
    const target = targetId ? listOf(social().phishTargets).find(t => t.id === targetId) || null : null;
    const character = target?.character || contact?.character;
    // An email to them has already worked, or its reply isn't in yet (by hand or by Mythos): one line, no
    // question, nothing spent. A reply that said no leaves them open to a cast like anyone else.
    const status = target ? personMailStatus(target) : 'open';
    if (status === 'landed') return say('already_landed', 'alreadyLanded');
    if (status === 'waiting') return say('reply_pending', 'replyPending');
    const influence = win().socialInfluence;
    if (contact && typeof character === 'string' && character && typeof influence?.isLockedOut === 'function' && influence.isLockedOut(character, 'email')) {
        return say('locked_out', 'lockedOut');
    }
    const { feed, mail } = computersFor(found.siteId, contact);
    if (!feed || (contact && !mail)) return say('no_computer', contact ? 'needComputer' : 'needComputerFeed');
    // Mythos has already given up on them: the same answer again, with no question and nothing spent
    if (target && contact) {
        try {
            const { givenUpLine } = await import('./mythos-people.js');
            const line = givenUpLine(s, found.profile.person);
            if (line) return { ok: false, reason: 'given_up', text: line };
        } catch (e) { console.warn('[mythos] people module failed to load', e); }
    }
    // Nothing new on the feed: without a mail address there is nothing to ask; with one, only tries cost
    const nothingNew = !somethingToRead(found.profile.person, feed.scenarioData?.minigameData?.siteIds);
    if (nothingNew && !contact) return say('nothing_new', 'nothingNew');
    // An email alone can't win them: Mythos can only read. With nothing to read it says so, free
    const readOnly = !!contact && needsMoreThanWords(target) && !(await onlyInk(contact));
    if (readOnly && nothingNew) return say('needs_more', 'needsMore');
    const need = nothingNew ? PEOPLE_COSTS.draft : PEOPLE_COSTS.post;
    const left = assistantWallet(s).left();
    if (left < need) {
        const text = withTopUps(s, mythosPersonLine('fewTokens', { npcId, left: tokensText(left), need: tokensText(need) }));
        return { ok: false, reason: 'no_tokens', text, left, need };
    }
    return { ok: true, left, run: { settings: s, npcId, person: found.profile.person, name, targetId: contact ? targetId : null, feed, mail: contact ? mail : null, ...(nothingNew ? { nothingNew } : {}), ...(readOnly ? { readOnly } : {}) } };
}

/** The one question before a run at a person: the same words for anyone bar the name and the mail. */
export async function mythosPersonAsk(reach) {
    const s = settings();
    const w = win();
    if (!s || !reach?.run) return false;
    if (typeof w.gameConfirm !== 'function') return true;
    const them = pronounWords(listOf(social().people).find(x => x.id === reach.run.person)?.pronouns).them;
    const q = personQuestion({ name: s.name, person: reach.run.name, them, left: assistantWallet(s).left(), mail: !!reach.run.mail, nothingNew: reach.run.nothingNew === true, readOnly: reach.run.readOnly === true });
    try { return (await w.gameConfirm(q.text, q.yes, q.no, { armMs: 300 })) === true; } catch (e) { return false; }
}

export async function mythosPersonOpen(run) {
    if (!run) return null;
    const { runOnPerson } = await import('./mythos-people.js');
    return runOnPerson(run);
}

// ---- Mythos reads mail on a held machine or an opened account (systems/mythos-mailbox.js, loaded on demand) ----
//
//   mythosMailWaiting(hostId, { held })  unread mail on a machine the player holds (`held`: by hand; else a held
//                                  link's fetched view shows a session on it), 0 otherwise. For a PC
//                                  the page knows nothing about, a free quote is asked in the background
//   mythosMailUnloaded(hostId)     true when only the server knows what is unread there. No request.
//   mythosMailDevice(hostId)       true when the machine has a mail device giving a usable account. No request.
//   mythosOfferMail(source, name)  mythos-mailbox.js offerMail: 'none' | 'empty' | 'no' | 'started' | 'busy'
//   mythosPersonMail(npcId)        the same for a person whose account the player opened: 'none' when there is none
//   mythosBusyNow()                true, with the busy line said, while another Mythos run is on
// Each is today's nothing (0, false, 'none') where people is off or the role lacks the side. The module
// loads the first time one is asked where people is on, so the first glow tick may still read 0.

let MAILBOX = null;
let mailboxLoading = null;
function mailbox() {
    if (MAILBOX || !mythosUses()) return MAILBOX;
    mailboxLoading ??= import('./mythos-mailbox.js').then((m) => { MAILBOX = m; return m; })
        .catch((e) => { console.warn('[mythos] mail module failed to load', e); mailboxLoading = null; return null; });
    return null;
}
const mailboxNow = async () => mailbox() || (mythosUses() ? mailboxLoading : null);

/** A held link's fetched view shows the player's own session on this machine. */
function sessionInViews(hostId) {
    const links = win().networkLinks;
    if (typeof links?.list !== 'function' || typeof links.lastView !== 'function') return false;
    return links.list().some((f) => viewRows(links.lastView(f.id)).some((r) => r.id === hostId && r.session));
}

export function mythosMailWaiting(hostId, { held = false } = {}) {
    const m = mailbox();
    if (!m || typeof hostId !== 'string' || !hostId) return 0;
    if (!held && !sessionInViews(hostId)) return 0;
    return m.mailWaiting(hostId);
}

export function mythosMailUnloaded(hostId) {
    const m = mailbox();
    return !!m && typeof hostId === 'string' && !!hostId && m.mailUnloaded(hostId);
}

export function mythosMailDevice(hostId) {
    const m = mailbox();
    return !!m && typeof hostId === 'string' && !!hostId && m.mailDevice(hostId);
}

export async function mythosOfferMail(source, name) {
    const m = await mailboxNow();
    return m ? m.offerMail(source, name) : 'none';
}

export function mythosBusyNow() {
    const m = mailbox();
    return !!m && m.sayBusy();
}

/** The person's opened accounts: kind 'found', theirs, with the unlocking global true, in list order. */
function openedAccounts(npcId) {
    const found = typeof npcId === 'string' ? profileOf(npcId) : null;
    const person = found?.profile?.person;
    if (typeof person !== 'string' || !person) return [];
    const g = globals();
    return listOf(social().mailClient?.accounts).filter((a) => a.kind === 'found' && a.person === person
        && typeof a.id === 'string' && a.id && typeof a.unlockedBy === 'string' && g[a.unlockedBy] === true);
}

/** Whether a person has an opened account Mythos could read (the glow and the tap). No request. */
export function mythosPersonMailOpen(npcId) {
    return !!mailbox() && mythosUses()?.includes('people') === true && openedAccounts(npcId).length > 0;
}

export async function mythosPersonMail(npcId) {
    const accounts = openedAccounts(npcId);
    if (!accounts.length || mythosUses()?.includes('people') !== true) return 'none';
    const m = await mailboxNow();
    if (!m) return 'none';
    if (m.sayBusy()) return 'busy';
    const name = personName(npcId, profileOf(npcId));
    // The first that quotes a count above 0; all at 0 says the last one's line
    let empty = null;
    for (const a of accounts) {
        const quote = await m.quoteMail({ account: a.id });
        if (!quote) continue;
        if (quote.count > 0) return m.offerMail({ account: a.id }, name, { quote });
        empty = { account: a.id, quote };
    }
    return empty ? m.offerMail({ account: empty.account }, name, { quote: empty.quote }) : 'none';
}

// ---- a hint at a locked door or object (systems/mythos-hints.js, loaded on demand) ----

/**
 * One hint at a lock: `{ kind: 'door'|'object', id, thing, here }` (mythos-cast.js). A mission
 * without the assistant sends nothing. Resolves to mythos-hints.js askHint's { status }.
 */
export async function mythosHint(target = {}) {
    const s = settings();
    if (!s) return { status: 'off' };
    const { askHint } = await import('./mythos-hints.js');
    return askHint({ ...target, settings: s, w: win() });
}

// ---- a run under way, so that a page that reloads in the middle of one can say so ----

const INTERRUPTED_LINE = '{name} was interrupted while working on {target}. Anything you paid for is kept.';
const interruptedPace = { everyMs: 700 };
export { interruptedPace as INTERRUPTED_PACE };

/** A run at a person or a mailbox run has started: kind 'person' | 'mailbox', name as the player knows it. */
export const markRunning = (s, kind, name) => writeDraftMark(s, 'running', { kind, name });
/** The run ended, however it ended. */
export function clearRunning(s) {
    const key = draftKey(s, 'running');
    DRAFT_MARKS.delete(key);
    try { draftStore()?.removeItem(key); } catch (e) { /* this page still knows */ }
}

/**
 * Once, on page load: a mark still there means a reload cut a run off. The mark is cleared at once; the line
 * waits until the player can see it (no Resume dialog, title screen or minigame), twice in a row so that a
 * dialog still being built is not talked over.
 */
export function sayInterrupted() {
    const s = settings();
    const mark = s ? readDraftMark(s, 'running') : null;
    if (!mark) return;
    clearRunning(s);
    const target = typeof mark.name === 'string' && mark.name ? mark.name : 'it';
    let clear = 0;
    const look = () => {
        const w = typeof window !== 'undefined' ? window : null;
        if (!w) return;
        const up = w.breakEscapeSessionOverlayShowing === true || !!w.MinigameFramework?.isOpen?.('title-screen')
            || !!w.MinigameFramework?.currentMinigame || typeof w.gameAlert !== 'function';
        clear = up ? 0 : clear + 1;
        if (clear < 2) { setTimeout(look, interruptedPace.everyMs); return; }
        w.gameAlert(INTERRUPTED_LINE.split('{name}').join(s.name).split('{target}').join(target), 'info', s.name, 6000);
    };
    setTimeout(look, interruptedPace.everyMs);
}

// ---- the draft Mythos leaves in the New message form (here, so it is known after a reload, before any cast) ----

const DRAFT_FIELDS = ['contactId', 'to', 'subject', 'templates', 'slots', 'attachment', 'link', 'freeText'];
const ordered = (v) => (Array.isArray(v) ? v.map(ordered) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordered(v[k])])) : (v === undefined ? null : v));
const draftPrint = (d) => JSON.stringify(DRAFT_FIELDS.map((f) => ordered(d?.[f] ?? null)));

/** Two composer drafts the same, field by field (key order ignored). */
export function sameDraft(a, b) {
    return !!a && typeof a === 'object' && !!b && typeof b === 'object' && draftPrint(a) === draftPrint(b);
}

const DRAFT_MARKS = new Map(); // the page copy, for when storage is refused
const draftStore = () => (win().breakEscapeConfig?.gameId ? win().localStorage : null);
const draftKey = (s, what) => `mythos-looked:${win().breakEscapeConfig?.gameId || ''}:${s.name}:mail-${what}`;
function readDraftMark(s, what) {
    const key = draftKey(s, what);
    try { const raw = draftStore()?.getItem(key); if (raw) return JSON.parse(raw); } catch (e) { /* the page copy */ }
    return DRAFT_MARKS.get(key) || null;
}
function writeDraftMark(s, what, value) {
    const key = draftKey(s, what);
    DRAFT_MARKS.set(key, value);
    try { draftStore()?.setItem(key, JSON.stringify(value)); } catch (e) { /* this page still knows */ }
}
export function forgetDraftMarks() { DRAFT_MARKS.clear(); }

/** The draft Mythos left: { account, draft, to, failed }, or null. */
export const leftDraft = (s) => readDraftMark(s, 'left');
export const markLeftDraft = (s, mark) => writeDraftMark(s, 'left', mark);
/** Saved forms nobody wrote anything in (a person picked in "To" and no more): not the player's drafts. */
export function blankDrafts(s) {
    const list = readDraftMark(s, 'blank');
    return Array.isArray(list) ? list : [];
}

function isBlank(d, composer) {
    if (!d || composer.contactId !== d.contactId || composer._subjectId) return false;
    if (d.freeText || d.attachment || d.link || Object.values(d.slots || {}).some(Boolean)) return false;
    return Object.entries(d.templates || {}).every(([part, id]) => !id || (part === 'from' && composer.fromForced)
        || (composer._deliberate?.(part) === false && id === composer._defaultTemplate?.(composer.templateSet(part))));
}

function syncDraftNote(client) {
    const s = settings();
    const composer = client.composer;
    if (!s || !composer?.root || client._mythosRunning) return;
    const mark = leftDraft(s);
    let text = '';
    if (mark?.draft && sameDraft(composer.draft(), mark.draft)) {
        text = `${s.name} wrote this draft.${mark.failed && mark.to ? ` It didn't convince ${mark.to}.` : ''}`;
    }
    let note = composer.root.querySelector('.mythos-draft-note');
    if (!text) { note?.remove(); return; }
    const title = composer.root.querySelector('.mail-compose-title');
    if (!title) return;
    if (!note) {
        note = composer.root.ownerDocument.createElement('p');
        note.className = 'mail-compose-hint mythos-draft-note';
        title.after(note);
    }
    if (note.textContent !== text) note.textContent = text;
}

/** The mail program calls this when it opens New message, and with each draft it saves. */
function noteDraft(client, saved = null) {
    const s = settings();
    const composer = client?.composer;
    if (!s || !composer?.root) return;
    if (saved && isBlank(saved, composer) && !blankDrafts(s).some((b) => sameDraft(b, saved))) {
        writeDraftMark(s, 'blank', [...blankDrafts(s), JSON.parse(JSON.stringify(saved))].slice(-12));
    }
    syncDraftNote(client);
    const Observer = composer.root.ownerDocument?.defaultView?.MutationObserver || win().MutationObserver;
    if (Observer && !composer._mythosNoted) {
        composer._mythosNoted = true;
        // The form is rebuilt on every change: the line goes back in, or goes for good
        new Observer(() => { if (client.composer === composer) syncDraftNote(client); }).observe(composer.root, { childList: true });
    }
}
if (typeof window !== 'undefined') window.mythosDraftNote = noteDraft;
