/**
 * Mail scheduler and the client side of mailState (00 S9, §10 "Timing and
 * delivery", §10a "mailState").
 *
 * Owns window.mailScheduler.state, the in-memory mailState:
 *   { mailboxes: { <id>: { messages: [...], unread } }, jobs: [...], threads: {},
 *     drafts: {}, metrics: {} }
 * The mail client reads and writes it through the helpers below; state-sync.js
 * reads it through exportMailState() as a keyed section.
 *
 * Jobs. A job waits for a wall-clock countdown and then delivers:
 *   text: { jobId, kind: "text", targetId, accountId, msgId, text, outcomeGlobal, remainingMs }
 *         appends `text` (if any) to the inbox of `accountId` as a reply, removes the
 *         job, then sets `outcomeGlobal` to true through the shared global writer.
 *         A silent text job (text "", outcomeGlobal null) appends and sets nothing.
 *   seed: { jobId, kind: "seed", messageId, mailbox, remainingMs | global }
 *         a seeded message held back by its deliverAt.
 *   ink:  { jobId, kind: "ink", character, npcId, accountId, msgId, vars, knot, remainingMs }
 *         stored and counted down here; delivered by the handler the mail runner
 *         registers with registerKind("ink", fn) (Phase 1b). A handler returning
 *         false means "not ready, try next tick" (the NPC manager's convention).
 *
 * The countdown is held as a wall-clock deadline (spike F3: a hidden tab's timers
 * can stop for minutes, so a ticked counter would drift). `remainingMs` is
 * computed from the deadline when exported, and turned back into a deadline on
 * restore, so the time a page is closed does not count. The tick comes from the
 * NPC manager's 1 s loop, plus one on visibilitychange so a reply that fell due
 * while the tab was hidden arrives as soon as the tab is shown.
 *
 * A mission with no mail (no social.mailClient, nothing restored, nothing written)
 * exports null, so state-sync sends no mailState key at all (R4).
 *
 * The saved section (00 §10a "Persistence"): one key per message
 * (mailboxes.<box>.<msgId>) and one per thread (threads.<character>:<accountId>),
 * so a read mark or a delivery sends one message. Seeded mail is scenario data:
 * it is saved as a stub { id, seeded: true, read, gameTime } and rebuilt from
 * social.mailClient.seededMessages on load. The unread count is derived, never saved.
 */
import { writeGlobal } from './global-writer.js';

// Fields the server keeps on a message (game.rb MAIL_MESSAGE_KEYS); others are dropped
// here so the client never holds state that would vanish on reload.
export const MAIL_MESSAGE_FIELDS = [
  'id', 'thread', 'mailbox', 'folder', 'fromAccount', 'from', 'to', 'targetId', 'subject',
  'templates', 'slots', 'body', 'attachment', 'link', 'landed', 'tells', 'time', 'gameTime',
  'read', 'kind', 'seeded', 'links', 'attachments', 'highlights', 'pendingMessage', 'hiddenText', 'hiddenTextLabel', 'forwardOf'
];

// Default reply delay when neither the character nor the target authors one (00 §10)
export const DEFAULT_REPLY_DELAY_SECONDS = 20;

// Mirror of the mail sanitiser limits in game.rb (SYNC_DELTAS_PLAN 2.1). The
// export clips below reproduce the server's cuts exactly, so the seed built from
// the bootstrap (R1) matches the client's export and nothing is resent on the
// first sync after a load. The social-mail-state-export constants test reads each
// of these from game.rb's source and fails if a value drifts. Names match the
// server; MAIL_MESSAGE_FIELDS (above) keeps its own name, mapped in that test.
export const MAIL_DRAFT_KEYS = ['to', 'subject', 'templates', 'slots', 'attachment', 'link', 'targetId', 'headerFrom', 'contactId', 'freeText'];
export const MAIL_BODY_KEYS = ['body', 'hiddenText', 'hiddenTextLabel'];
export const MAIL_FOLDERS = ['inbox', 'sent'];
export const MAIL_EXPECT_MODES = ['choices', 'compose', 'waiting'];
export const MAX_MAIL_BODY_CHARS = 4000;
export const MAX_MAIL_STRING = 1000;
export const MAX_MAIL_JSON_DEPTH = 6;
export const MAX_MAIL_JSON_ENTRIES = 200;
export const MAX_MAIL_JSON_KEY_CHARS = 100;
export const MAX_MAIL_TELL_CHARS = 100;
export const MAX_MAIL_TELLS = 50;
export const MAX_MAIL_ID_LENGTH = 300;
export const MAX_MAIL_BOX_ID_CHARS = 100;
export const MAX_MAIL_THREAD_KEY_CHARS = 200;
export const MAX_MAIL_THREAD_CHOICES = 20;
export const MAX_MAIL_THREAD_POSITION_BYTES = 61440;
export const MAX_MAIL_EXPECT_TARGET_CHARS = 100;
export const MAX_MAIL_EXPECT_OPTIONS = 10;
export const MAX_MAIL_DRAFT_ACCOUNT_CHARS = 100;

// Code-point helpers (SYNC_DELTAS_PLAN 2.1). Ruby counts code points, JavaScript
// counts UTF-16 units, so an astral character is cut at a different place on each
// side. The mail export clips measure and cut by code points to mirror the server.
// A module-local copy (the same code lives in npc-conversation-state.js and as
// NPCManager statics) so no node harness copy list changes; one node test
// (test/js/cp-helpers.test.mjs) runs every copy over the same astral strings.

/** True when s has at most n code points. */
export function cpWithin(s, n) {
  // A UTF-16 length never undercounts code points, so this fast path is exact.
  if (s.length <= n) return true;
  return Array.from(s).length <= n;
}

/** The first n code points of s. */
export function cpSlice(s, n) {
  if (s.length <= n) return s;
  return Array.from(s).slice(0, n).join('');
}

/** UTF-8 byte length, the server's bytesize (SYNC_DELTAS_PLAN 2.1). */
const utf8ByteLength = s => new TextEncoder().encode(s).length;

// Rails' present?: a non-empty string with a non-whitespace character.
const mailPresent = s => typeof s === 'string' && /\S/u.test(s);
const mailBoxId = s => mailPresent(s) && cpWithin(s, MAX_MAIL_BOX_ID_CHARS);
const mailId = s => mailPresent(s) && cpWithin(s, MAX_MAIL_ID_LENGTH);

/**
 * Plain JSON only, an exact mirror of game.rb sanitize_mail_json: short strings,
 * finite numbers, booleans and null, objects and arrays at most MAX_MAIL_JSON_DEPTH
 * deep. JSON.stringify writes NaN and Infinity as null, so a number is kept as is
 * and the server never receives a non-finite float (SYNC_DELTAS_PLAN 2.1).
 */
export function clipMailJson(value, depth = 0) {
  if (typeof value === 'string') return cpSlice(value, MAX_MAIL_STRING);
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (Array.isArray(value)) {
    if (depth >= MAX_MAIL_JSON_DEPTH) return [];
    return value.slice(0, MAX_MAIL_JSON_ENTRIES).map(v => clipMailJson(v, depth + 1));
  }
  if (value && typeof value === 'object') {
    if (depth >= MAX_MAIL_JSON_DEPTH) return {};
    const out = {};
    for (const [k, v] of Object.entries(value).slice(0, MAX_MAIL_JSON_ENTRIES)) {
      if (cpWithin(k, MAX_MAIL_JSON_KEY_CHARS)) out[k] = clipMailJson(v, depth + 1);
    }
    return out;
  }
  return undefined;
}

/**
 * The server's stored form of one mailboxes.<box>.<id> message, an exact mirror
 * of the mailboxes branch of mail_state_updates followed by sanitize_mail_message
 * (game.rb). `fullKey` is the whole `mailboxes.<box>.<id>` key; the ids come from
 * it, as the server's split('.', 2) does. Returns undefined when the key or value
 * is not one the server would store (that key is then not exported); never null:
 * a deletion is a missing key handled by the keyed diff (R5 n6).
 */
export function clipMailMessage(fullKey, msg) {
  if (typeof fullKey !== 'string' || !fullKey.startsWith('mailboxes.')) return undefined;
  const rest = fullKey.slice('mailboxes.'.length);
  const dot = rest.indexOf('.');
  if (dot < 0) return undefined; // no message id after the box id
  const boxId = rest.slice(0, dot);
  const msgId = rest.slice(dot + 1);
  if (!mailBoxId(boxId) || !mailId(msgId)) return undefined;
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return undefined;

  const merged = { ...msg, id: msgId }; // the server stores the id from the key
  const clean = {};
  for (const key of MAIL_MESSAGE_FIELDS) {
    if (!(key in merged)) continue;
    const value = merged[key];
    if (MAIL_BODY_KEYS.includes(key)) {
      if (typeof value === 'string') clean[key] = cpSlice(value, MAX_MAIL_BODY_CHARS);
    } else if (key === 'folder') {
      if (MAIL_FOLDERS.includes(value)) clean[key] = value;
    } else if (key === 'gameTime') {
      if (typeof value === 'number') clean[key] = value;
    } else if (key === 'read' || key === 'seeded') {
      if (value === true || value === false) clean[key] = value;
    } else if (key === 'landed') {
      if (value === true || value === false || value === null) clean[key] = value;
    } else if (key === 'tells') {
      if (Array.isArray(value)) {
        clean[key] = value.filter(t => typeof t === 'string' && cpWithin(t, MAX_MAIL_TELL_CHARS)).slice(0, MAX_MAIL_TELLS);
      }
    } else {
      clean[key] = clipMailJson(value, 0);
    }
  }
  return clean;
}

/**
 * The server's stored form of one threads.<key> value, an exact mirror of the
 * threads branch of mail_state_updates and sanitize_mail_threads (game.rb).
 * `fullKey` is the whole `threads.<key>` key. Returns undefined when the thread
 * is not one the server stores; a thread with no stored sub-keys exports as {}.
 */
export function clipMailThread(fullKey, thread) {
  if (typeof fullKey !== 'string' || !fullKey.startsWith('threads.')) return undefined;
  const threadKey = fullKey.slice('threads.'.length);
  if (!mailPresent(threadKey) || !cpWithin(threadKey, MAX_MAIL_THREAD_KEY_CHARS)) return undefined;
  if (!thread || typeof thread !== 'object' || Array.isArray(thread)) return undefined;

  const entry = {};
  const position = thread.position;
  if (typeof position === 'string') {
    if (utf8ByteLength(position) <= MAX_MAIL_THREAD_POSITION_BYTES) entry.position = position;
  } else if (position && typeof position === 'object' && !Array.isArray(position)) {
    if (utf8ByteLength(JSON.stringify(position)) <= MAX_MAIL_THREAD_POSITION_BYTES) entry.position = position;
  }
  if (Array.isArray(thread.choices)) entry.choices = clipMailJson(thread.choices.slice(0, MAX_MAIL_THREAD_CHOICES), 0);
  const expects = thread.expects;
  if (expects && typeof expects === 'object' && !Array.isArray(expects) && MAIL_EXPECT_MODES.includes(expects.mode)) {
    const clean = { mode: expects.mode };
    if (typeof expects.targetId === 'string' && cpWithin(expects.targetId, MAX_MAIL_EXPECT_TARGET_CHARS)) clean.targetId = expects.targetId;
    if (Array.isArray(expects.options)) {
      const opts = expects.options.filter(o => typeof o === 'string').slice(0, MAX_MAIL_EXPECT_OPTIONS).map(o => cpSlice(o, MAX_MAIL_STRING));
      if (opts.length > 0) clean.options = opts;
    }
    entry.expects = clean;
  }
  return entry;
}

/**
 * The server's stored form of the whole drafts object, an exact mirror of
 * sanitize_mail_drafts (game.rb). Returns undefined when `drafts` is not an
 * object (the server returns nil for it).
 */
export function clipMailDrafts(drafts) {
  if (!drafts || typeof drafts !== 'object' || Array.isArray(drafts)) return undefined;
  const clean = {};
  for (const [accountId, draft] of Object.entries(drafts)) {
    if (typeof accountId !== 'string' || !cpWithin(accountId, MAX_MAIL_DRAFT_ACCOUNT_CHARS)) continue;
    if (!draft || typeof draft !== 'object' || Array.isArray(draft)) continue;
    const picked = {};
    for (const k of MAIL_DRAFT_KEYS) if (k in draft) picked[k] = clipMailJson(draft[k], 0);
    clean[accountId] = picked;
  }
  return clean;
}

/**
 * The saved (nested) mailState turned into the flat keyed form exportMailState()
 * emits (mailboxes.<box>.<id>, threads.<key>, jobs, drafts, metrics), so the R1
 * seed is built from the same keys the client diffs against (SYNC_DELTAS_PLAN 3.2).
 * The server already stored the sanitised form, so a saved value flattens to the
 * same value the export produces; comparison is by stableJson, so jsonb key order
 * does not matter.
 */
export function flattenSavedMailState(saved) {
  const out = {};
  if (!saved || typeof saved !== 'object') return out;
  const boxes = saved.mailboxes;
  if (boxes && typeof boxes === 'object') {
    for (const [boxId, box] of Object.entries(boxes)) {
      for (const m of (box && Array.isArray(box.messages) ? box.messages : [])) {
        if (m && m.id !== undefined && m.id !== null) out[`mailboxes.${boxId}.${m.id}`] = m;
      }
    }
  }
  if (Array.isArray(saved.jobs)) out.jobs = saved.jobs;
  const threads = saved.threads;
  if (threads && typeof threads === 'object') {
    for (const [k, v] of Object.entries(threads)) out[`threads.${k}`] = v;
  }
  if (saved.drafts && typeof saved.drafts === 'object') out.drafts = saved.drafts;
  if (saved.metrics && typeof saved.metrics === 'object') out.metrics = saved.metrics;
  return out;
}

const pick = (obj, fields) => {
  const out = {};
  for (const f of fields) if (obj[f] !== undefined) out[f] = obj[f];
  return out;
};

let idSeq = 0;
// The scenario timers' stop (ui/scenario-timer-dispatcher.js scenarioTimersStoppedSince): the final debrief has
// begun or the mission is over. Read through window; null when there is none.
function stoppedSince() {
  try {
    const since = typeof window !== 'undefined' ? window.scenarioTimersStoppedSince?.() : null;
    return Number.isFinite(since) ? since : null;
  } catch (e) { return null; }
}
function armStamp() {
  stoppedSince();
  return Date.now();
}
// A saved job the final debrief itself queued (its id carries the time it was made: newId's 'job_', or mail-ink.js
// newPlainJobId's 'plain_', which a mapping's sendEmail gets): a reload delivers it. The fixed ids callers pass
// (timed_<npc>_<n>) carry no time.
function sentInSavedDebrief(jobId) {
  const m = /^(?:job|plain)_([0-9a-z]+)_[0-9a-z]+$/.exec(String(jobId || ''));
  if (!m) return false;
  try { return window.endingCheck?.armedInSavedDebrief?.(parseInt(m[1], 36)) === true; } catch (e) { return false; }
}

const newId = prefix => `${prefix}_${Date.now().toString(36)}_${(++idSeq).toString(36)}`;

function emptyState() {
  return { mailboxes: {}, jobs: [], threads: {}, drafts: {}, metrics: {} };
}

// What a seeded message saves: the player's state only (00 §10a). The text is
// rebuilt from the scenario on load.
function seededStub(m) {
  const stub = { id: m.id, seeded: true, read: m.read === true };
  if (Number.isFinite(m.gameTime)) stub.gameTime = m.gameTime;
  return stub;
}

// savedMailState's messages per mailbox: { <box>: [message, ...] }. The server
// stores mailboxes nested; dotted keys (mailboxes.<box>.<msgId>, or a whole
// mailboxes.<box>) are accepted too.
function savedMailboxes(saved) {
  const boxes = {};
  const add = (id, list) => { boxes[id] = (boxes[id] || []).concat(list); };
  for (const [id, box] of Object.entries(saved.mailboxes || {})) {
    if (box && typeof box === 'object') add(id, Array.isArray(box.messages) ? box.messages : []);
  }
  for (const [key, value] of Object.entries(saved)) {
    if (!key.startsWith('mailboxes.') || !value || typeof value !== 'object') continue;
    const rest = key.slice('mailboxes.'.length);
    const dot = rest.indexOf('.');
    if (dot === -1) add(rest, Array.isArray(value.messages) ? value.messages : []);
    else add(rest.slice(0, dot), [{ ...value, id: value.id ?? rest.slice(dot + 1) }]);
  }
  return boxes;
}

export class MailScheduler {
  /**
   * @param {Object} [opts]
   * @param {function():number} [opts.now]   wall clock (tests pass a fake)
   * @param {function} [opts.writeGlobal]    the shared writer (tests pass a fake)
   * @param {Object} [opts.scenario]         defaults to window.gameScenario
   */
  constructor({ now = () => Date.now(), writeGlobal: writer = writeGlobal, scenario = null } = {}) {
    this.now = now;
    this.writeGlobal = writer;
    this._scenario = scenario;
    this.state = emptyState();
    this.active = false;          // the mission has mail, or mail state exists
    this._due = new Map();        // jobId -> wall-clock deadline (ms)
    // jobId -> when a job added after load started counting (the scenario's own seeds and saved jobs have none).
    // A job counting from before the scenario timers stopped (the final debrief, the mission's end) waits.
    this._armedAt = new Map();
    this._debriefOwn = new Set();   // restored jobs the saved debrief queued: never held (sentInSavedDebrief)
    this._stopSince = null;
    this._loading = false;
    this._handlers = new Map();   // job kind -> delivery handler
    this._listeners = new Set();  // fn(event, data)
    this._handlers.set('text', job => this._deliverText(job));
    this._handlers.set('seed', job => this._deliverSeed(job));
    this._onVisibility = () => { if (typeof document === 'undefined' || document.visibilityState === 'visible') this.tick(); };
  }

  get scenario() {
    return this._scenario || (typeof window !== 'undefined' ? window.gameScenario : null) || null;
  }

  get mailClientConfig() {
    return this.scenario?.social?.mailClient || null;
  }

  /**
   * Set up for a scenario: build the seeded mail, the configured mailboxes and
   * the deliverAt seed jobs from the scenario, then apply the saved section on
   * top (restore). A scenario with no social.mailClient and no saved state stays
   * inactive and exports nothing.
   * @param {Object} [opts]
   * @param {Object} [opts.scenario]
   * @param {Object} [opts.saved] - savedMailState from the server (nested shape)
   */
  init({ scenario = null, saved = null } = {}) {
    if (scenario) this._scenario = scenario;
    this.state = emptyState();
    this._due.clear();
    this._armedAt.clear();
    this._debriefOwn.clear();
    const config = this.mailClientConfig;
    const hasSaved = saved && typeof saved === 'object' && Object.keys(saved).length > 0;
    this.active = !!config || !!hasSaved;
    if (!this.active) return this;
    this._loading = true;
    try {
      if (config) this._loadSeeded(config);
      if (hasSaved) this.restore(saved);
    } finally { this._loading = false; }
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.removeEventListener('visibilitychange', this._onVisibility);
      document.addEventListener('visibilitychange', this._onVisibility);
    }
    return this;
  }

  // --- persistence -------------------------------------------------------

  /**
   * The keyed section for state-sync, or null for a mission with no mail:
   *   "mailboxes.<box>.<msgId>": one message (a seeded one as a stub),
   *   "threads.<character>:<accountId>": one thread's position,
   *   jobs, drafts, metrics: one key each.
   * Jobs carry remainingMs computed from their deadlines now. Mailbox ids hold
   * no dot (validator), so the server splits the key on the first dot.
   */
  exportMailState() {
    if (!this.active) return null;
    const out = {};
    const seeds = this._seedsById();
    for (const [boxId, box] of Object.entries(this.state.mailboxes)) {
      for (const m of box.messages || []) {
        if (!m || !m.id) continue;
        const seeded = m.seeded === true || seeds.get(m.id)?.mailbox === boxId;
        const key = `mailboxes.${boxId}.${m.id}`;
        // Export the server's stored form, so the seed built from the bootstrap
        // matches and the message is not resent on the first sync (R1, 2.1).
        const clipped = clipMailMessage(key, seeded ? seededStub(m) : m);
        if (clipped !== undefined) out[key] = clipped;
      }
    }
    out.jobs = this.exportJobs();
    for (const [key, thread] of Object.entries(this.state.threads)) {
      const fullKey = `threads.${key}`;
      const clipped = clipMailThread(fullKey, thread);
      if (clipped !== undefined) out[fullKey] = clipped;
    }
    const drafts = clipMailDrafts(this.state.drafts);
    if (drafts !== undefined) out.drafts = drafts;
    out.metrics = this.state.metrics;
    return out;
  }

  /** The scenario's seeded messages by id. */
  _seedsById() {
    const map = new Map();
    for (const m of this.mailClientConfig?.seededMessages || []) if (m?.id) map.set(m.id, m);
    return map;
  }

  /** Jobs with their current remainingMs (a seed job waiting on a global has none). */
  exportJobs() {
    const now = this.now();
    // Through _tendStop, so a save after a thaw that no tick has seen yet moves the held deadlines on first (it
    // only shifts them: it sends nothing)
    const since = this._tendStop(now);
    return this.state.jobs.map(job => {
      const out = { ...job };
      // A job held by the stop keeps the time it had left when the stop began
      const at = this._heldByStop(job.jobId, since) ? Math.min(now, since) : now;
      if (this._due.has(job.jobId)) out.remainingMs = Math.max(0, Math.round(this._due.get(job.jobId) - at));
      return out;
    });
  }

  /**
   * Apply savedMailState on top of the scenario-built state in this.state
   * (init builds it first; 00 §10a "Persistence"):
   *   - a seeded stub becomes the authored message with the stub's read and
   *     gameTime; a stub whose message has gone from the scenario is dropped;
   *   - the player's own messages, jobs, threads, drafts and metrics come from
   *     the save;
   *   - a deliverAt seed with a stub is delivered, one with a saved job is
   *     pending, and one with neither keeps the fresh job init gave it (the
   *     scenario gained it after the save);
   *   - mailboxes and immediate seeds the save lacks are kept, so a configured
   *     mailbox with no messages is there after a reload.
   * Each saved job's remainingMs becomes a deadline from now.
   */
  restore(saved) {
    if (!saved || typeof saved !== 'object') return;
    this.active = true;
    const fresh = this.state;
    const freshDue = new Map(this._due);
    const seeds = this._seedsById();
    const state = emptyState();
    const stubbed = new Set();
    for (const [id, list] of Object.entries(savedMailboxes(saved))) {
      const messages = [];
      for (const m of list) {
        if (!m || typeof m !== 'object' || !m.id) continue;
        if (m.seeded === true) {
          const authored = seeds.get(m.id);
          if (!authored) continue; // gone from the scenario
          stubbed.add(m.id);
          messages.push(this._fromStub(authored, m));
        } else {
          messages.push(pick(m, MAIL_MESSAGE_FIELDS));
        }
      }
      state.mailboxes[id] = { messages, unread: 0 };
    }
    for (const [id, box] of Object.entries(fresh.mailboxes || {})) {
      const target = state.mailboxes[id] || (state.mailboxes[id] = { messages: [], unread: 0 });
      for (const m of box.messages || []) {
        if (!stubbed.has(m.id) && !target.messages.some(x => x.id === m.id)) target.messages.push(m);
      }
    }
    for (const box of Object.values(state.mailboxes)) this._recount(box);

    const threads = {};
    if (saved.threads && typeof saved.threads === 'object' && !Array.isArray(saved.threads)) Object.assign(threads, saved.threads);
    for (const [key, value] of Object.entries(saved)) {
      if (key.startsWith('threads.') && value && typeof value === 'object') threads[key.slice('threads.'.length)] = value;
    }
    state.threads = threads;
    for (const key of ['drafts', 'metrics']) {
      if (saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key])) state[key] = saved[key];
    }

    this.state = state;
    this._due.clear();
    const savedSeedJobs = new Set();
    for (const job of Array.isArray(saved.jobs) ? saved.jobs : []) {
      if (!job || !job.jobId || !job.kind) continue;
      const { remainingMs, ...rest } = job;
      this.state.jobs.push(rest);
      if (job.kind === 'seed' && job.messageId) savedSeedJobs.add(job.messageId);
      if (!(job.kind === 'seed' && job.global)) {
        this._due.set(job.jobId, this.now() + Math.max(0, Number(remainingMs) || 0));
        if (sentInSavedDebrief(job.jobId)) this._debriefOwn.add(job.jobId);
      }
    }
    for (const job of fresh.jobs || []) {
      if (job.kind !== 'seed' || stubbed.has(job.messageId) || savedSeedJobs.has(job.messageId)) continue;
      if (this.state.jobs.some(j => j.jobId === job.jobId)) continue;
      this.state.jobs.push(job);
      if (freshDue.has(job.jobId)) this._due.set(job.jobId, freshDue.get(job.jobId));
    }
  }

  /** An authored seeded message rebuilt from its saved stub (read, gameTime). */
  _fromStub(authored, stub) {
    const rec = this.normaliseSeeded(authored);
    if (typeof stub.read === 'boolean') rec.read = stub.read;
    if (Number.isFinite(stub.gameTime)) {
      rec.gameTime = stub.gameTime;
      const clock = typeof window !== 'undefined' ? window.gameClock : null;
      if (!authored.time && clock?.configured && clock.formatClock) rec.time = clock.formatClock(stub.gameTime);
    }
    return rec;
  }

  // --- mailbox helpers (used by the mail client) -------------------------

  /** The mailbox record, created empty if missing. */
  ensureMailbox(id) {
    this.active = true;
    if (!this.state.mailboxes[id]) this.state.mailboxes[id] = { messages: [], unread: 0 };
    return this.state.mailboxes[id];
  }

  /**
   * Append a message record to a mailbox (its `mailbox` field is set). Fields the
   * server does not keep are dropped. Returns the stored record.
   */
  addMessage(mailboxId, record) {
    const box = this.ensureMailbox(mailboxId);
    const message = pick({ ...record, mailbox: mailboxId }, MAIL_MESSAGE_FIELDS);
    if (!message.id) message.id = newId('msg');
    // Stamp a time on any record that carries none (a Sent record from the bridge), so
    // the list row shows one like a reply or seeded mail does (P1-T T10). Replies and
    // seeded mail already set their own time, so this leaves them untouched.
    if (!message.time) {
      const stamp = this._clockStamp();
      message.time = stamp.time;
      if (message.gameTime == null) message.gameTime = stamp.gameTime;
    }
    box.messages.push(message);
    this._recount(box);
    return message;
  }

  /** Find a message by id in any mailbox. */
  findMessage(id) {
    for (const box of Object.values(this.state.mailboxes)) {
      const m = box.messages.find(x => x.id === id);
      if (m) return m;
    }
    return null;
  }

  markRead(mailboxId, messageId, read = true) {
    const box = this.state.mailboxes[mailboxId];
    const m = box?.messages.find(x => x.id === messageId);
    if (!m || m.read === read) return false;
    m.read = read;
    this._recount(box);
    return true;
  }

  /** One draft per account; null clears it. */
  setDraft(accountId, draft) {
    this.active = true;
    if (draft === null || draft === undefined) delete this.state.drafts[accountId];
    else this.state.drafts[accountId] = draft;
  }

  /** A thread's saved story position, choices and expects, keyed "<character>:<accountId>". */
  setThread(key, thread) {
    this.active = true;
    if (thread === null || thread === undefined) delete this.state.threads[key];
    else this.state.threads[key] = thread;
  }

  _recount(box) {
    // Agree with mail-data.recountUnread: anything not strictly read counts as unread, so a
    // restored message that lost its read flag is counted the same way in both (only strict
    // read === true is read).
    box.unread = box.messages.filter(m => m.folder !== 'sent' && m.read !== true).length;
  }

  /**
   * Drop messages the server trimmed to fit the 1 MB cap (00 §10a, P1-D).
   * state-sync calls this with the keys the server reported so the live state
   * matches what was saved.
   *
   * A key is either a [boxId, msgId] pair (unambiguous) or the server's dotted
   * string mailboxes.<box>.<msgId>. The validator forbids a dot in a mailbox id
   * (validate_social mail dotted_ids), so the dotted form is safe, but rather
   * than trust a first-dot split we resolve [box, msgId] against the live state:
   * each split point is tried and the first that names a box holding that message
   * is the one dropped. A dot in the box id therefore no longer misroutes the
   * drop (IMPL_REVIEW_MECHANICS minor 3).
   * @param {Array<string|[string,string]>} keys
   */
  dropMessages(keys) {
    if (!Array.isArray(keys)) return;
    for (const key of keys) {
      if (Array.isArray(key) && typeof key[0] === 'string' && typeof key[1] === 'string') {
        this._dropMessage(key[0], key[1]);
        continue;
      }
      if (typeof key !== 'string' || !key.startsWith('mailboxes.')) continue;
      const rest = key.slice('mailboxes.'.length);
      for (let dot = rest.indexOf('.'); dot >= 0; dot = rest.indexOf('.', dot + 1)) {
        if (this._dropMessage(rest.slice(0, dot), rest.slice(dot + 1))) break;
      }
    }
  }

  /** Remove one message by [boxId, msgId] from the live state. Returns true if it was there. */
  _dropMessage(boxId, msgId) {
    const box = this.state.mailboxes[boxId];
    if (!box || !Array.isArray(box.messages)) return false;
    const i = box.messages.findIndex(m => m && m.id === msgId);
    if (i < 0) return false;
    box.messages.splice(i, 1);
    this._recount(box);
    return true;
  }

  // --- jobs --------------------------------------------------------------

  /** Reply delay in ms for a target or character: emailReplyDelay seconds, default 20. */
  replyDelayMs({ targetId = null, character = null } = {}) {
    const social = this.scenario?.social || {};
    const fromChar = character ? social.characters?.[character]?.emailReplyDelay : undefined;
    const targets = Array.isArray(social.phishTargets) ? social.phishTargets : Object.values(social.phishTargets || {});
    const fromTarget = targetId ? targets.find(t => t?.id === targetId)?.emailReplyDelay : undefined;
    const seconds = [fromChar, fromTarget].find(v => Number.isFinite(v) && v >= 0);
    return (seconds ?? DEFAULT_REPLY_DELAY_SECONDS) * 1000;
  }

  /**
   * Queue a job. `delayMs` sets the countdown (omit it for a seed job that
   * waits on `global`). Returns the stored job.
   */
  addJob(job, delayMs = 0) {
    this.active = true;
    const { remainingMs, ...rest } = job;
    const stored = { jobId: job.jobId || newId('job'), ...rest };
    this.state.jobs.push(stored);
    if (!(stored.kind === 'seed' && stored.global)) {
      const ms = Number.isFinite(remainingMs) ? remainingMs : delayMs;
      this._due.set(stored.jobId, this.now() + Math.max(0, ms || 0));
      if (!this._loading) this._armedAt.set(stored.jobId, armStamp());
    }
    return stored;
  }

  /**
   * A data-only target's reply (00 §10). `outcomeGlobal` is kept only when the
   * message landed, so the outcome is never set by a failed send. text "" with
   * outcomeGlobal null is the silent job of withReply mode.
   * SE-A: `missGlobal` (replies.onMiss.setGlobal) is kept only when it did not land, and
   * rides in the same stored outcomeGlobal field (the field the save and the server's
   * mailState sanitiser already keep), so a job only ever carries one of the two.
   */
  scheduleTextJob({ targetId, accountId, msgId, text = '', outcomeGlobal = null, missGlobal = null, landed = false, delayMs, messageId = null }) {
    const delay = Number.isFinite(delayMs) ? delayMs : this.replyDelayMs({ targetId });
    const global = landed ? outcomeGlobal : missGlobal;
    return this.addJob({
      kind: 'text', targetId, accountId, msgId,
      text: typeof text === 'string' ? text : '',
      outcomeGlobal: typeof global === 'string' && global ? global : null,
      // A fixed id for the delivered message (call-away's busy mail): delivered at most once
      ...(messageId ? { messageId } : {})
    }, delay);
  }

  /**
   * Bring the replies to `msgId` forward to `now` (mail-readers.js: the person
   * has finished reading). Only text and ink replies already queued, never a
   * chaser: none is added, none is moved later, and _armedAt is left alone so a scenario stop still
   * holds them. They go out on the next tick. Returns how many moved.
   */
  hastenReplies(msgId, now = this.now()) {
    if (!msgId) return 0;
    let moved = 0;
    for (const job of this.state.jobs) {
      if ((job.kind !== 'text' && job.kind !== 'ink') || job.msgId !== msgId || job.chaser) continue;
      const due = this._due.get(job.jobId);
      if (due === undefined || due <= now) continue;
      this._due.set(job.jobId, now);
      moved++;
    }
    return moved;
  }

  /** Delivery handler for a job kind: fn(job) -> false to retry next tick. */
  registerKind(kind, fn) {
    this._handlers.set(kind, fn);
  }

  /** Listen for 'mail_delivered' { mailbox, message, job } and 'mail_job_done' { job }. */
  onEvent(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit(event, data) {
    for (const fn of this._listeners) {
      try { fn(event, data); } catch (e) { console.error('[MailScheduler] listener failed', e); }
    }
    if (typeof window !== 'undefined') window.eventDispatcher?.emit?.(event, data);
  }

  /** Is a job due? Countdown jobs by deadline; global-gated seed jobs by the global. */
  _isDue(job, now) {
    if (job.kind === 'seed' && job.global) return !!(typeof window !== 'undefined' && window.gameState?.globalVariables?.[job.global]);
    const due = this._due.get(job.jobId);
    return due !== undefined && now >= due;
  }

  /**
   * Deliver every job that is due. Called each second from the NPC manager's
   * loop. A delivery appends its message and removes its job in the same
   * synchronous step, so a sync never sees one without the other.
   * @returns {number} jobs completed
   */
  tick(now = this.now()) {
    if (!this.active || this.state.jobs.length === 0) return 0;
    const since = this._tendStop(now);
    let done = 0;
    for (const job of [...this.state.jobs]) {
      if (!this._isDue(job, now)) continue;
      if (this._due.has(job.jobId) && this._heldByStop(job.jobId, since)) continue;
      const handler = this._handlers.get(job.kind);
      if (!handler) continue; // e.g. an ink job before the runner is registered
      let result;
      try { result = handler(job); } catch (e) {
        console.error(`[MailScheduler] job ${job.jobId} failed`, e);
        continue; // kept, retried next tick
      }
      if (result === false) continue;
      this._removeJob(job.jobId);
      done++;
      this._emit('mail_job_done', { job });
    }
    return done;
  }

  /** A countdown job held by the stop: counting from before it began (or from load). */
  _heldByStop(jobId, since) {
    if (since === null || since === undefined || this._debriefOwn.has(jobId)) return false;
    const armed = this._armedAt.get(jobId);
    // The event that opened the debrief may have queued it just before the chat opened (ending-check.js)
    let own = null;
    try { own = window.endingCheck?.debriefOwnFrom?.() ?? null; } catch (e) { own = null; }
    const from = Number.isFinite(own) && own < since ? own : since;
    return !(Number.isFinite(armed) && armed >= from);
  }

  /** The stop's start now (null when none). At a thaw the held deadlines move on by the stopped time; when one stop
   *  ended and another began between two calls, by the time between their starts. */
  _tendStop(now) {
    const since = stoppedSince();
    const was = this._stopSince;
    if (was !== null && since !== was) {
      const away = Math.max(0, (since ?? now) - was);
      for (const [jobId, due] of this._due) if (this._heldByStop(jobId, was)) this._due.set(jobId, due + away);
    }
    this._stopSince = since;
    return since;
  }

  _removeJob(jobId) {
    this.state.jobs = this.state.jobs.filter(j => j.jobId !== jobId);
    this._due.delete(jobId);
    this._armedAt.delete(jobId);
    this._debriefOwn.delete(jobId);
  }

  /** Who a data-only target's reply comes from: its contact, else its target address. */
  _senderFor(targetId) {
    const mc = this.mailClientConfig || {};
    const contact = (mc.contacts || []).find(c => c?.targetId === targetId);
    const social = this.scenario?.social || {};
    const targets = Array.isArray(social.phishTargets) ? social.phishTargets : Object.values(social.phishTargets || {});
    const target = targets.find(t => t?.id === targetId);
    const address = target?.address || contact?.addresses?.[0] || '';
    return { name: contact?.name || target?.name || address || targetId, address };
  }

  _accountAddress(accountId) {
    const account = (this.mailClientConfig?.accounts || []).find(a => a?.id === accountId);
    if (!account) return '';
    // A created account's address is the chosen createMenu entry, not the static
    // record (A10: a data-only reply to a player-made account had an empty To).
    if (account.kind === 'created') {
      const globals = (typeof window !== 'undefined') ? window.gameState?.globalVariables : null;
      const choice = (account.createMenu || []).find(m => m && m.id === globals?.[`acct_${account.id}_choice`]);
      if (choice?.address) return choice.address;
    }
    return account.address || '';
  }

  /**
   * A scenario time ("HH:MM") for a scenario that does not run the game clock (the awareness
   * kiosk episodes, the SOC labs): the authored mailClient.clock, else the latest authored
   * seeded-message time, so a sent mail or a reply reads in scene time instead of the real wall
   * clock sitting beside the scenario's own 09:xx stamps (awareness E5-8/N9, m7). Null when the
   * scenario authors neither, in which case the wall clock stays as the last resort.
   */
  _scenarioClockTime() {
    const cfg = this.mailClientConfig;
    const asKey = (t) => {
      const m = typeof t === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(t.trim()) : null;
      if (!m) return null;
      const h = Number(m[1]); const min = Number(m[2]);
      return (h >= 0 && h < 24 && min >= 0 && min < 60) ? h * 60 + min : null;
    };
    if (cfg && typeof cfg.clock === 'string' && asKey(cfg.clock) != null) return cfg.clock;
    const seeds = Array.isArray(cfg?.seededMessages) ? cfg.seededMessages : [];
    let best = null; let bestKey = -1;
    for (const s of seeds) {
      const k = asKey(s && s.time);
      if (k != null && k >= bestKey) { bestKey = k; best = s.time; }
    }
    return best;
  }

  _clockStamp() {
    const clock = typeof window !== 'undefined' ? window.gameClock : null;
    const gameTime = clock?.elapsedMs ? clock.elapsedMs() : 0;
    let time;
    if (clock?.configured && clock.formatClock) time = clock.formatClock(gameTime);
    else {
      const scene = this._scenarioClockTime();
      if (scene) time = scene;
      else { const d = new Date(this.now()); time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
    }
    return { time, gameTime };
  }

  _deliverText(job) {
    if (job.text && !(job.messageId && this.findMessage(job.messageId))) {
      const sent = job.msgId ? this.findMessage(job.msgId) : null;
      const subject = sent?.subject ? (/^re:/i.test(sent.subject) ? sent.subject : `Re: ${sent.subject}`) : '';
      const message = this.addMessage(job.accountId, {
        id: job.messageId || newId('msg'),
        thread: `${job.targetId}:${job.accountId}`,
        folder: 'inbox',
        from: this._senderFor(job.targetId),
        to: this._accountAddress(job.accountId),
        targetId: null,
        subject,
        body: job.text,
        attachment: null,
        link: null,
        landed: null,
        tells: [],
        ...this._clockStamp(),
        read: false
      });
      this._removeJob(job.jobId); // message and job removal in one step
      this._emit('mail_delivered', { mailbox: job.accountId, message, job });
    }
    if (job.outcomeGlobal) this.writeGlobal(job.outcomeGlobal, true);
    return true;
  }

  _deliverSeed(job) {
    const authored = (this.mailClientConfig?.seededMessages || []).find(m => m?.id === job.messageId);
    if (!authored) return true; // gone from the scenario: drop the job
    const mailbox = job.mailbox || authored.mailbox;
    // A partial save can keep both the delivered message (as a stub) and its seed job. If the
    // message is already in the mailbox, drop the job without delivering a second copy.
    const existing = this.state.mailboxes[mailbox];
    if (existing && Array.isArray(existing.messages) && existing.messages.some(m => m && m.id === job.messageId)) {
      this._removeJob(job.jobId);
      return true;
    }
    const message = this.addMessage(mailbox, this.normaliseSeeded(authored));
    this._removeJob(job.jobId);
    this._emit('mail_delivered', { mailbox: message.mailbox, message, job });
    return true;
  }

  /** An authored seeded message as a stored record (00 §10a): read = !unread, seeded: true. */
  normaliseSeeded(authored) {
    const { unread, deliverAt, ...rest } = authored;
    const stamp = this._clockStamp();
    return pick({
      folder: 'inbox', tells: [], landed: null, targetId: null,
      ...rest,
      time: authored.time || stamp.time,
      gameTime: stamp.gameTime,
      read: !unread,
      seeded: true
    }, MAIL_MESSAGE_FIELDS);
  }

  _loadSeeded(config) {
    for (const m of config?.seededMessages || []) {
      if (!m?.id || !m.mailbox) continue;
      this.ensureMailbox(m.mailbox);
      const at = m.deliverAt;
      if (at && (Number.isFinite(at.afterSeconds) || at.global)) {
        this.addJob({ jobId: `seed_${m.id}`, kind: 'seed', messageId: m.id, mailbox: m.mailbox, ...(at.global ? { global: at.global } : {}) },
          Number.isFinite(at.afterSeconds) ? at.afterSeconds * 1000 : 0);
      } else {
        this.addMessage(m.mailbox, this.normaliseSeeded(m));
      }
    }
    for (const box of config?.mailboxes || []) if (box?.id) this.ensureMailbox(box.id);
  }
}

export const mailScheduler = new MailScheduler();
if (typeof window !== 'undefined') {
  window.mailScheduler = mailScheduler;
  // The mail client (mail-client-minigame.js) reads the live mailState from
  // window.mailState; it is always the scheduler's object. Assigning one adopts
  // it as the live state (in place, so the client's edits are what is synced).
  Object.defineProperty(window, 'mailState', {
    configurable: true,
    get: () => mailScheduler.state,
    set: value => {
      if (!value || typeof value !== 'object') return;
      for (const key of ['mailboxes', 'threads', 'drafts', 'metrics']) if (!value[key] || typeof value[key] !== 'object') value[key] = {};
      if (!Array.isArray(value.jobs)) value.jobs = [];
      mailScheduler.state = value;
      mailScheduler.active = true;
    }
  });
}
export default mailScheduler;
