/**
 * CRACKER RUN: john typed at the Terminal's `$` prompt (HACK2 H4, part 2)
 * =======================================================================
 * The impure half of cli-gen/cracker-console.js: it reads the keyring, posts POST /games/:id/crack with the
 * module's body as it is, waits out a server wait with one timer, and prints the module's lines.
 *
 * The answer goes straight to the module, which keeps only its status fields: nothing here logs, stores or
 * copies it, so a password never reaches a line, the history or this state. It goes to the keyring by refresh.
 *
 * One state per game, in page memory, so saved lists and a wait outlive the console. Closing the console clears
 * the timers; an unfinished wait is timed again when a console next runs a cracker command.
 */
import * as CC from './cli-gen/cracker-console.js';

export const KEYRING_FAILED_TEXT = 'Could not reach your keyring. Type that again.';

const POST_LIMIT_MS = 20000;
const GAMES = new Map(); // game id -> { state, live }
export function _resetCrackRuns() { GAMES.clear(); }

/**
 * `print(lines)` draws lines; `done()` is called when the prompt may have been given back.
 * The rest are for tests: gameId, now, setTimeout, clearTimeout, keyring, api, intelFacts, dispatcher.
 */
export function createCrackRun(deps = {}) {
    const win = () => (typeof window !== 'undefined' ? window : {});
    const now = deps.now || (() => Date.now());
    const later = deps.setTimeout || ((fn, ms) => setTimeout(fn, ms));
    const cancel = deps.clearTimeout || ((t) => clearTimeout(t));
    const print = (lines) => { if (!closed && lines?.length) deps.print?.(lines); };
    const done = () => { if (!closed && !holding()) deps.done?.(); };
    const keyring = () => deps.keyring || win().keyring || null;
    const api = () => {
        if (deps.api) return deps.api;
        const c = win().ApiClient || win().APIClient;
        return c ? (body, opts) => c.post('/crack', body, opts) : null;
    };
    const intelFacts = () => deps.intelFacts || win().gameScenario?.social?.intelFacts || {};

    const gameId = String(deps.gameId ?? win().breakEscapeConfig?.gameId ?? '');
    if (!GAMES.has(gameId)) {
        GAMES.set(gameId, { state: CC.createState({ tzOffsetMin: -new Date().getTimezoneOffset() }, now()), live: null });
    }
    const game = GAMES.get(gameId);
    const timers = new Map(); // hash id -> timer
    let closed = false;
    const mine = {}; // this console: the one that typed john owns the run
    const owns = () => game.owner === mine;
    let loading = null; // the words waiting for the keyring's first answer
    const queued = []; // words typed on the same line while it was waited for
    let asked = false;
    let aborted = new Set(); // hashes stopped while their post was out

    /** The keyring's cached answer into the state; false when it has none yet. */
    function adopt() {
        const k = keyring();
        const a = k?.listAnswer?.();
        if (k && !a) return false;
        const rows = (Array.isArray(a?.entries) ? a.entries : []).map((row) => {
            // the keyring's own countdown knows how much of a wait is left; the cached row says the full wait
            const left = row?.status === 'running' ? k.crackSecondsLeft?.(row.id) : null;
            return Number.isFinite(left) ? { ...row, readyInSeconds: left } : row;
        });
        game.state = CC.adopt(game.state, { rows, crackFacts: a ? k.crackFacts : [], intelFacts: intelFacts() }, now());
        return true;
    }

    const refresh = () => {
        let out;
        try { out = keyring()?.refresh?.(); } catch (e) { out = null; }
        return Promise.resolve(out).catch(() => null).then(() => { if (!closed) adopt(); });
    };

    /** One timer for a running wait this console started; at its end the one automatic post. */
    function arm(hashId) {
        cancel(timers.get(hashId));
        timers.delete(hashId);
        const run = Object.hasOwn(game.state.runs, hashId) ? game.state.runs[hashId] : undefined;
        if (closed || !run || !Number.isFinite(run.deadline) || run.autoPosted
            || (run.answer?.status ?? run.row?.status) !== 'running') return;
        timers.set(hashId, later(() => {
            timers.delete(hashId);
            const auto = CC.autoPost(game.state, hashId, now());
            if (!auto) { arm(hashId); return; } // woken early
            game.state = auto.state;
            send(auto.post);
        }, Math.max(0, run.deadline - now())));
    }
    const armAll = () => { for (const id of Object.keys(game.state.started)) arm(id); };

    async function send({ hashId, seq, body }) {
        const post = api();
        let answer = null; // a network failure
        if (post) {
            // a post that hangs is given up, and counts as no reply
            const stop = new AbortController();
            const limit = later(() => stop.abort(), POST_LIMIT_MS);
            try { answer = await post(body, { signal: stop.signal }); }
            catch (err) { answer = typeof err?.body?.reason === 'string' ? { ...err.body, success: false } : null; }
            cancel(limit);
        }
        // the server ran the post even if the console has closed: ask for the new keyring either way
        const refreshed = refresh();
        const inFront = game.state.fg?.hashId === hashId;
        const r = CC.answer(game.state, hashId, seq, answer, now());
        game.state = r.state;
        if (aborted.delete(hashId) && (r.wait > 0 || game.state.finishedAway.includes(hashId))) game.state = { ...game.state, restorable: hashId };
        const handedOn = inFront && !owns(); // another console took this run over
        (handedOn ? game.print : print)(r.lines);
        if (!closed && r.lines.length) game.state = CC.seenAway(game.state, hashId);
        if (r.wait !== null) (closed ? game.live?.arm : arm)?.(hashId);
        done();
        if (handedOn) game.release?.();
        await refreshed;
    }

    function command(words) {
        const r = CC.command(game.state, words, now());
        const took = r.state.fg && r.state.fg !== game.state.fg && !owns();
        game.state = r.state;
        if (took) {
            const release = game.release;
            Object.assign(game, { owner: mine, print, release: done });
            release?.(); // the console that had it gets its prompt back
        }
        print(r.lines);
        if (r.post) send(r.post);
        else if (r.wait !== null && game.state.fg) arm(game.state.fg.hashId);
        done();
    }

    function run(words) {
        if (closed) return;
        if (loading) { queued.push(words); return; }
        // like the cracker window, ask afresh on first use; the cached answer is read for this line
        const first = !asked;
        asked = true;
        if (adopt()) { command(words); if (first) refresh(); return; }
        loading = words;
        refresh().then(() => {
            const held = loading;
            loading = null;
            if (closed || !held) return;
            if (adopt()) {
                command(held);
                while (queued.length && !holding()) command(queued.shift());
            } else { queued.length = 0; print([[{ text: KEYRING_FAILED_TEXT, cls: 'note' }]]); done(); }
        });
    }

    const holding = () => !closed && (loading !== null || (game.state.fg !== null && owns()));

    /** Ctrl+C or q: the prompt back at once. A wait goes on, and its one post still goes. */
    function abort() {
        if (loading) { loading = null; queued.length = 0; done(); return; }
        const fg = game.state.fg;
        if (!fg || !owns()) return;
        const out = Object.hasOwn(game.state.runs, fg.hashId) ? game.state.runs[fg.hashId] : undefined;
        if (out && out.seq > out.accepted) aborted.add(fg.hashId);
        const r = CC.abort(game.state, now());
        game.state = r.state;
        print(r.lines);
        done();
    }

    /** A key (or a typed line) while john has the prompt. */
    function key(text = '') {
        if (!owns()) return;
        if (String(text).trim().toLowerCase() === 'q') abort();
        else print(CC.statusLines(game.state, now()));
    }

    const onFacts = () => { if (!closed) refresh(); };
    const dispatcher = deps.dispatcher || win().eventDispatcher || null;
    dispatcher?.on?.('intel_collected', onFacts);
    dispatcher?.on?.('npc_posted:*', onFacts);

    function dispose() {
        if (game.state.fg && owns()) game.state = CC.abort(game.state, now()).state;
        closed = true;
        loading = null;
        for (const t of timers.values()) cancel(t);
        timers.clear();
        dispatcher?.off?.('intel_collected', onFacts);
        dispatcher?.off?.('npc_posted:*', onFacts);
        if (game.live?.arm === arm) game.live = null;
    }

    game.live = { arm };
    // a new console times a wait only after a fresh keyring answer
    if (Object.keys(game.state.started).length) {
        refresh().then(() => {
            if (closed) return;
            const away = CC.takeAway(game.state);
            game.state = away.state;
            print(away.lines);
            armAll();
        });
    }
    return { run, holding, key, abort, dispose };
}
