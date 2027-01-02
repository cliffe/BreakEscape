// NPCManager with event → knot auto-mapping and conversation history
// OPTIMIZED: InkEngine caching, event listener cleanup, debug logging
// default export NPCManager
import { isInLineOfSight, drawLOSCone, clearLOSCone, getNPCFacingDirection, losVisualSuppressed, losVisualOutOfRoom, losCatchSpent } from './npc-los.js';
import { playerIsTalking, playerIsBusy, phoneThreadAtRest, screenOverPlayer } from './talk-busy.js';
import { timedTextHold, loadOverlayUp, missionBriefUpcoming, TIMED_TEXT_SETTLE_MS } from './timed-text-hold.js';
import { classifyPhoneLine, phoneStepLines, contactShownName, contactNameHidden, contactShownNameGlobal } from '../minigames/phone-chat/phone-chat-speaker.js';
import { parseLiteral } from '../utils/parse-literal.js';
// player-idle.js playerBusy, loaded lazily so the many test harnesses that copy this file by list need no new entry.
// Only a waitUntilIdle person-chat mapping reads it (_idleChatBusy), with a minigame/knock-out fallback until it loads.
let playerBusyFn = null;
import('./player-idle.js').then((m) => { playerBusyFn = m.playerBusy; }).catch(() => { /* fallback in _idleChatBusy */ });

// The InkEngine class, once imported: with it and the story cached, a knot bark builds the
// NPC's engine with no await, so it can mark a gate refusal answered in time (R3 n4)
let InkEngineClass = null;
async function loadInkEngineClass() {
  if (!InkEngineClass) InkEngineClass = (await import('./ink/ink-engine.js')).default;
  return InkEngineClass;
}

/**
 * Safe condition evaluator — replaces eval() for CSP compliance (unsafe-eval blocked).
 * Supports the condition patterns used in scenario eventMappings:
 *   "value === true"
 *   "value >= 4"
 *   "data.prop === 'string'"
 *   "data.prop && data.prop.includes('substring')"
 *   "data.result.maxAttemptsReached === true"   (dotted paths; a missing link is undefined)
 *   "data.level < data.previous"                (a data./globalVars. operand on the right)
 */
export function safeEvaluateCondition(conditionStr, eventData) {
  const value = eventData?.value;
  const name  = eventData?.name;

  // Helper: follow a dotted path ("result.maxAttemptsReached") into an object.
  // Any missing link gives undefined rather than throwing.
  function dig(root, path) {
    let cur = root;
    for (const key of path.split('.')) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[key];
    }
    return cur;
  }

  // Helper: resolve "value", "data.prop[.sub...]", or "globalVars.prop[.sub...]" from eventData
  function resolveLHS(token) {
    const t = token.trim();
    if (t === 'value') return value;
    if (t === 'name')  return name;
    const propMatch = t.match(/^data\.(\w+(?:\.\w+)*)$/);
    if (propMatch) return dig(eventData, propMatch[1]);
    const globalMatch = t.match(/^globalVars\.(\w+(?:\.\w+)*)$/);
    if (globalMatch) return dig(window.gameState?.globalVariables, globalMatch[1]);
    return undefined;
  }

  // Helper: apply a comparison operator
  function applyOp(lhs, op, rhs) {
    switch (op) {
      case '===': return lhs === rhs;
      case '!==': return lhs !== rhs;
      case '>=':  return lhs >= rhs;
      case '<=':  return lhs <= rhs;
      case '>':   return lhs > rhs;
      case '<':   return lhs < rhs;
      default:    return false;
    }
  }

  // Evaluate a single (non-&&) term. Supports:
  //   negation:   "!globalVars.X" / "!value"
  //   includes:   "data.prop.includes('sub')" / "globalVars.prop.includes('sub')"
  //   comparison: "value OP literal" / "data.prop OP literal" / "globalVars.prop OP literal",
  //               and "data.a OP data.b" / "data.a OP globalVars.b" (operand on the right)
  //   bare truthy:"value" / "data.prop" / "globalVars.prop"
  //   literal:    "false" / "true"
  function evaluateSingle(expr) {
    expr = expr.trim();

    // Literal true / false. Retired eventMappings stay in place with "condition": "false"
    // (mappings are keyed by index, so a row is never removed); this keeps them silent.
    if (expr === 'false') return false;
    if (expr === 'true') return true;

    // Negation
    if (expr.startsWith('!')) {
      return !evaluateSingle(expr.slice(1).trim());
    }

    // "<lhs>.includes('substring')"
    const includesMatch = expr.match(/^(value|data(?:\.\w+)+|globalVars(?:\.\w+)+)\.includes\(['"]([^'"]*)['"]\)$/);
    if (includesMatch) {
      const lhs = resolveLHS(includesMatch[1]);
      // A list of ids (network_device_unplugged's endedPcIds) is tested by membership
      if (Array.isArray(lhs)) return lhs.includes(includesMatch[2]);
      return !!(lhs && typeof lhs === 'string' && lhs.includes(includesMatch[2]));
    }

    // "<lhs> OP literal"
    // The right-hand side may be a literal or a data./globalVars. operand
    // ("data.level < data.previous"); an unquoted value/name stays a literal string.
    const compareMatch = expr.match(/^(value|name|data(?:\.\w+)+|globalVars(?:\.\w+)+)\s*(===|!==|>=|<=|>|<)\s*(.+)$/);
    if (compareMatch) {
      const rhsToken = compareMatch[3].trim();
      const rhs = /^(data(?:\.\w+)+|globalVars(?:\.\w+)+)$/.test(rhsToken)
        ? resolveLHS(rhsToken)
        : parseLiteral(rhsToken);
      return applyOp(resolveLHS(compareMatch[1]), compareMatch[2], rhs);
    }

    // Bare truthy check on a recognised operand
    if (/^(value|name|data(?:\.\w+)+|globalVars(?:\.\w+)+)$/.test(expr)) {
      return !!resolveLHS(expr);
    }

    console.error(`❌ safeEvaluateCondition: unsupported condition term: "${expr}"`);
    return false;
  }

  // Compound conditions: every &&-separated term must pass. (Single terms fall through
  // to evaluateSingle unchanged, so existing "value === true" style conditions are
  // evaluated identically to before — this only makes previously-dead compound/negation
  // conditions work as their authors intended. Mirrors the timer/textVariant evaluators.)
  const s = conditionStr.trim();
  if (s.includes('&&')) {
    return s.split('&&').every(part => evaluateSingle(part));
  }
  return evaluateSingle(s);
}

let contactListRefreshQueued = false;
/**
 * A text or call row was added to a thread: if the phone is showing its contact list, redraw
 * the rows once the current tick's rows (a voicemail's lines, a burst of texts) are all in.
 * One refresh per tick; does nothing unless the open minigame is a phone-chat that is not closing.
 */
function scheduleContactListRefresh() {
  if (contactListRefreshQueued || typeof window === 'undefined') return;
  contactListRefreshQueued = true;
  (globalThis.queueMicrotask || (f => Promise.resolve().then(f)))(() => {
    contactListRefreshQueued = false;
    try {
      const open = window.MinigameFramework?.currentMinigame;
      if (open && open._sceneType === 'phone-chat' && !open._ending) open.ui?.refreshContactList?.();
    } catch (e) { /* the list redraws on its next open */ }
  });
}

export default class NPCManager {
  // Fields the chat minigames write onto an NPC entry at runtime (phone-chat keeps
  // its story position in storyState). Carried over a re-registration, and the
  // phone ones are saved to the server (exportPhoneState).
  static CONVERSATION_RUNTIME_FIELDS = ['storyState', 'currentKnot', 'lastEnteredKnot', 'preloadedKnot', 'deferredTags', 'deferredGlobals', 'deferredGlobalsBase'];

  // Limits on what a phone thread saves (exportPhoneState)
  static PHONE_HISTORY_MAX_MESSAGES = 150;
  // Delta sync (PHONE_STATE_DELTA_SYNC_PLAN 3.5): the per-contact fields a delta can change, and the
  // largest cursor the server accepts (games.rb MAX_PHONE_SEQ)
  static PHONE_FIELD_NAMES = ['storyState', 'storyPath', 'currentKnot', 'lastEnteredKnot', 'preloadedKnot',
    'deferredTags', 'deferredGlobals', 'deferredGlobalsBase', 'pendingCall'];
  static PHONE_SEQ_MAX = 1000000;
  // A delayMs mapping whose delay is up while a minigame is open checks again this often
  static DELAYED_MAPPING_RETRY_MS = 500;
  // Presence bark earshot wait: how often a presence bark that the player cannot see or hear is looked at again (_awaitEarshot). Tests lower it.
  static EARSHOT_POLL_MS = 500;
  // Same value as REACTION_TAIL_MS in npc-barks.js: a held later exchange line waits at least this long after its blocker shows. No new import.
  static EARSHOT_STAGGER_TAIL_MS = 800;
  // sendTimedMessage.waitUntilIdle: a text held this long past its due time is delivered anyway (maxWaitMs overrides)
  static DEFAULT_WAIT_IDLE_MAX_MS = 120000;
  /** maxWaitMs as stored: a positive whole number of ms, else null (the default cap applies). */
  static normaliseMaxWaitMs(x) { const n = Math.round(Number(x)); return n > 0 ? n : null; }
  // A person-chat mapping with waitUntilIdle is dropped (not opened) after waiting this long for an idle player (maxWaitMs overrides)
  static DEFAULT_IDLE_CHAT_MAX_MS = 60000;
  // Room preload (plan 15): how _holdForDormancy sorts an eventMapping's keys while its NPC's room sleeps. The S4
  // validator reads the same lists, so the two cannot drift.
  //  agency: what the player could see or hear; held until wake.
  //  idempotent: state keys a second run leaves unchanged; run at once, may sit beside held agency.
  //  repeating: state keys a second run would repeat (send, emit, add twice).
  static DORMANCY_KEYS = Object.freeze({
    agency: Object.freeze(['knot', 'bark', 'askCue', 'conversationMode', 'ring', 'openMinigame', 'walkIn', 'walkOut', 'endingCheck', 'navigateToPlayer']),
    idempotent: Object.freeze(['setGlobal', 'completeTask', 'skipTask', 'unlockTask', 'unlockAim', 'unlockDoor', 'closeDoor', 'setVisible',
      'patrolOverride', 'setPatrolSpeed', 'setDwellMultiplier']),
    repeating: Object.freeze(['needs', 'actions', 'emitEvent', 'addCapture', 'changeStoryPath', 'sendTimedMessage', 'sendEmail'])
  });
  // An event-mapping conversation (phone call, person-chat, video call) opens this long
  // after its event, so whatever it closed has torn down; a scripted conversation queued
  // behind another checks this often whether it can open (_queueScriptedConversation)
  static SCRIPTED_CALL_START_MS = 500;
  // A bark owed after a drop (mixed mapping) is forgotten after this long: a line owed for a stale reason is never shown minutes later
  static OWED_BARK_MAX_MS = 180000;
  static SCRIPTED_CALL_RETRY_MS = 500;
  static HELD_SAVE_MAX = 8;   // saved fight holds (saveHeldConversations)
  // A saved hold of a repeatable mapping older than this is dropped on resume: a reload long after
  // the fight should not open a conversation out of nowhere, and the beat will come round again.
  // A onceOnly hold has no later chance, so it is kept and its condition is re-read on resume instead.
  static HELD_SAVE_MAX_AGE_MS = 10 * 60 * 1000;
  // A closing scene open when the page went away (resumeForcedScene): { npcId, eventPattern, handlerIndex, at }
  static SCENE_RESUME_GLOBAL = '__scene_open';
  static SCENE_RESUME_WAIT_MS = 60 * 1000;   // longest wait on a Mission Brief still pending with nothing on screen
  static SCENE_RESUME_POLL_MS = 250;      // the resume's and the held rows' wait step
  static SCENE_RESUME_WATCH_MS = 1000;    // how often a resumed chat is checked for a teardown with no close
  static PHONE_MESSAGE_MAX_CHARS = 4000;
  static PHONE_DELIVERY_TAG_MAX_CHARS = 300; // a #delivery: tag (game.rb PHONE_DELIVERY_TAG_MAX)
  static PHONE_DELIVERY_TAGS_MAX = 5;
  // A call row's text and event, as game.rb keeps them (PHONE_CALL_ROW_TEXT, PHONE_CALL_EVENTS)
  static PHONE_CALL_ROW_TEXT = /^[A-Za-z0-9 ,:]{1,60}$/;
  static PHONE_CALL_EVENTS = ['missed', 'incoming', 'outgoing', 'no_answer', 'voicemail'];
  // 60.kilobytes, now a UTF-8 byte limit (the server's bytesize, game.rb
  // MAX_PHONE_STORY_STATE_BYTES), not a character count (SYNC_DELTAS_PLAN 2.1).
  static PHONE_STORY_STATE_MAX_BYTES = 61440;
  // Per-field phone export caps, server names (game.rb), measured in code points.
  static MAX_PHONE_TYPE_CHARS = 20;
  static MAX_PHONE_STORY_PATH_CHARS = 300;
  static MAX_PHONE_KNOT_CHARS = 200;
  static MAX_PHONE_DEFERRED_TAG_CHARS = 300;
  static MAX_PHONE_DEFERRED_TAGS = 100;
  static MAX_PHONE_SCALAR_KEY_CHARS = 100;
  // gameTime: elapsed game ms when the message arrived (window.gameClock), so its
  // shown time stays put across reopen and reload (messageClockText in game-clock.js)
  // callKnot: the call knot a call-recorded row came from, so a replay can find the earlier copy.
  // Knot-name characters only, as game.rb keeps it (PHONE_CALL_KNOT_FORMAT)
  static PHONE_CALL_KNOT_FORMAT = /^[A-Za-z0-9_.]{1,64}$/;
  // callAttempt: the ringer's id of the call that wrote the row (call-12), so a replay of an early hang-up
  // replaces only that attempt's rows. As game.rb keeps it (PHONE_CALL_ATTEMPT_FORMAT)
  static PHONE_CALL_ATTEMPT_FORMAT = /^[A-Za-z0-9_-]{1,32}$/;
  static PHONE_MESSAGE_FIELDS = ['type', 'text', 'timestamp', 'gameTime', 'read', 'isBark', 'timed', 'preloaded', 'deliveryTags', 'callEvent', 'callKnot', 'callAttempt'];

  // Code-point helpers (SYNC_DELTAS_PLAN 2.1). Ruby's String#length and [0, n]
  // count code points; JavaScript's length and slice count UTF-16 units, so a
  // string with an emoji or other astral character is cut at a different place
  // on each side. The export clips must count and cut by code points to mirror
  // the server exactly. Kept as module-local/static copies (here, and in
  // mail-scheduler.js and npc-conversation-state.js) rather than a shared
  // module, so no node harness copy list changes; one node test
  // (test/js/cp-helpers.test.mjs) runs every copy over the same astral strings.

  /** True when s has at most n code points. */
  static cpWithin(s, n) {
    // A UTF-16 length never undercounts code points, so this fast path is exact.
    if (s.length <= n) return true;
    return Array.from(s).length <= n;
  }

  /** The first n code points of s. */
  static cpSlice(s, n) {
    if (s.length <= n) return s;
    return Array.from(s).slice(0, n).join('');
  }

  /** UTF-8 byte length, the server's bytesize (SYNC_DELTAS_PLAN 2.1). */
  static utf8ByteLength(s) {
    return new TextEncoder().encode(s).length;
  }

  /**
   * Resolve a "Name:" speaker prefix to a character id (social build item 0.6,
   * data contract 00 S2). Same scan as person-chat's normalizeSpeakerId: the first
   * character, in registration order, whose id or displayName matches the name
   * (case-insensitive) wins. One change, for social characters only: when the
   * caller says the conversation's own NPC is a social character (preferOwn), and
   * the first match is by displayName alone and the own NPC has the same
   * displayName, the own NPC wins. Without preferOwn the old first-match scan runs
   * unchanged, so m01 to m08 (no social.characters) resolve exactly as before.
   * Whether to apply the tie rule to every conversation is an open question for the
   * user (P0-R R-01). An id match is never overridden.
   * The player matches by the `player` id only, never by the name they chose: a
   * player called "Agent HaX" must not take that NPC's lines.
   * @param {Object<string, {displayName?: string}>} characters - id -> character
   * @param {string} speakerName - the prefix text, e.g. "Priya Nair"
   * @param {string|null} ownNpcId - the NPC whose conversation this is
   * @param {{preferOwn?: boolean}} [options] - preferOwn: the own NPC is a social
   *   character (window.socialInfluence.isSocialCharacter), so it wins a name tie
   * @returns {string|null} the character id, in its own casing, or null
   */
  static resolveSpeakerId(characters, speakerName, ownNpcId = null, { preferOwn = false } = {}) {
    if (!characters || typeof speakerName !== 'string') return null;
    const normalized = speakerName.toLowerCase().trim();
    if (!normalized) return null;

    for (const [id, character] of Object.entries(characters)) {
      if (id.toLowerCase() === normalized) return id;
      if (id !== 'player' && character?.displayName && character.displayName.toLowerCase() === normalized) {
        const own = preferOwn && ownNpcId ? characters[ownNpcId] : null;
        if (own && id !== ownNpcId && own.displayName &&
            own.displayName.toLowerCase() === normalized) {
          return ownNpcId;
        }
        return id;
      }
    }
    return null;
  }

  constructor(eventDispatcher, barkSystem = null) {
    this.eventDispatcher = eventDispatcher;
    this.barkSystem = barkSystem;
    this.npcs = new Map();
    this.eventListeners = new Map(); // Track registered listeners for cleanup
    this.triggeredEvents = new Map(); // Track which events have been triggered per NPC
    this.conversationHistory = new Map(); // Track conversation history per NPC: { npcId: [ {type, text, timestamp, choiceText} ] }
    this.timedMessages = []; // Scheduled messages: { npcId, text, triggerTime, delivered, phoneId, targetKnot }
    this.timedConversations = []; // Scheduled conversations: { npcId, targetKnot, triggerTime, delivered }
    this.gameStartTime = Date.now(); // Track when game started for timed messages
    this.timerInterval = null; // Timer for checking timed messages
    this._timedMessageSeq = 0; // ids for mapping texts (see exportTimedMessages)
    this._savedPhoneState = new Map(); // npcId -> saved phone thread, applied when the NPC registers
    this._delayedMappings = new Map(); // npcId -> Map(eventKey -> timer id) for mappings with delayMs
    this._barkOwed = new Map();        // eventKey -> { at, run(eventData, presenceRoom) }: a bark of a mixed mapping dropped unheard, owed on its next event
    this._delayedBarkLives = new Map(); // npcId -> Map(timer key -> life): barkDelay timers whose cancel releases the once-only flag (m4)
    this._delayedBarkSeq = 0;          // key counter for barkDelay timers kept in _delayedMappings
    this._parkedDelayed = new Map();   // P139: npcId+eventKey -> delayMs mapping waiting for a minigame to close
    this._parkedSeq = 0;
    this._releasingParked = false;
    this._afterMinigameRun = null;     // { npcId, config } while a parked delayed mapping runs: its own bark is paced
    // Mappings held by holdWhileGlobal (see _holdForGlobal). Saved with the timed texts (exportTimedMessages `held`: the NPC,
    // pattern, mapping index, global, when it was held and the event's flat scalar data) and rebuilt from the scenario on a
    // reload (restoreTimedMessages), so a mapping held when the page reloads still runs when the global clears. Its config is
    // not saved. Release re-judges once, cooldown and the condition, so a game_loaded twin that already ran makes it drop.
    this._globalHeld = [];
    this._restoredGlobalHeldPending = [];   // saved held mappings whose NPC is not registered yet (_attachRestoredGlobalHeld)
    this._heldRestoreGen = 0;          // counts restoreTimedMessages calls; restored held rows carry the one that made them
    this._heldRestoreUnreset = false;  // a restore ran and the room reset that follows it in create() has not yet
    this._lastGlobalReleaseAt = 0;     // when _releaseGlobalHolds last let one through
    this._idleSince = -Infinity;      // start of the current idle spell (null: busy); a new game counts as settled
    this._globalClearedAt = 0;         // when the last hold global was seen clear (the lead-in starts here)
    this._globalGatedSince = 0;        // when a release first met its gate (the 120 s fallback counts from here)
    this._globalReleasedTexts = new Set(); // ids of texts a release scheduled: shown before the next release
    this._earshotSeq = 0;              // key counter for earshot waits kept in _delayedMappings
    this._earshotWaitBySeq = new Map(); // seq -> Map(eventKey -> { barkDelay, shownAt }): exchange members waiting for earshot
    this._earshotLiveByKey = new Map(); // eventKey -> { npcId, timerKey, life }: one live earshot wait per mapping
    this._roomEnteredSeq = 0;          // one number per room_entered dispatch, stamped on its eventData
    this._exchangeBySeq = new Map();   // seq -> { room, members: Map(eventKey -> { npcId, barkDelay, shown }) }
    this._dueMarks = new Map();        // npcId -> Set(eventKey): bark mappings parked behind a minigame (B1)
    this._reactionTokens = new Map();  // npcId -> Set(token): reactions fired and not yet seen and heard (B1)
    this._reactionSeq = 0;
    this._scriptedCall = null;        // the scripted conversation starting or open: { npcId, minigame, sceneType, label, knot }
    this._scriptedCallTaken = 0;      // counts conversations handed to the queue (opened, queued or deduped): interactions.js reads it
    this._scriptedCallQueue = [];     // scripted conversations that arrived while one was starting or open
    this._heldRecordsPending = this._readHeldRecords().length > 0;   // saved fight holds not yet read back (resumeHeldConversations)
    // A closing scene record loaded from the server and not yet over (resumeForcedScene): undefined until first read,
    // then null or { rec, state: 'pending' | 'queued' | 'open' }. A record written in this session is never loaded here.
    this._sceneResume = undefined;
    // Rows the hold refused (eventKey -> { npcId, eventPattern, config, eventData, roomId }): run again once when it ends
    this._sceneHeldRows = new Map();
    this._scriptedCallTimer = null;   // retry timer for the queue
    this._restoredTimedPending = new Map(); // id -> { triggerTime } for NPC-level texts not yet re-registered
    this._restoredConvPending = new Map();  // id -> triggerTime for timed conversations counting down at the save
    this._restoredTimedDelivered = new Set(); // ids of NPC-level texts delivered before a reload
    this._phoneStateSent = new Map(); // npcId -> JSON last confirmed saved (markPhoneStateSynced)
    // Phone delta sync (PHONE_STATE_DELTA_SYNC_PLAN 3.5). A contact has an ack record only while the
    // server has stated a cursor for it; without one its thread goes up in the whole form.
    // _phoneAck, _phoneNeedsWhole and _phoneWire are created on first use (getters below)
    this._npcVisibility = new Map(); // npcId -> bool, set by setVisible; saved and applied on register (N2)
    
    // OPTIMIZATION: Cache InkEngine instances and fetched stories
    this.inkEngineCache = new Map(); // { npcId: inkEngine }
    this.storyCache = new Map(); // { storyPath: storyJson }
    
    // LOS Visualization
    this.losVisualizations = new Map(); // { npcId: graphicsObject }
    this.losVisualizationEnabled = false; // Toggle LOS cone rendering
    this.losVisualizeAll = false; // true: debug mode, draw every NPC's cone; false: only NPCs with los.visualize
    
    // OPTIMIZATION: Debug mode (set via window.NPC_DEBUG = true)
    this.debug = false;

    // Teach the ending warning how to rebuild a held endingCheck mapping after a reload
    // (systems/ending-check.js). ending-check.js is imported before this is constructed.
    if (typeof window !== 'undefined') {
      window.endingCheck?.registerRebuilder?.('mapping', (record) => this._rebuildHeldMapping(record));
    }
  }

  /**
   * OPTIMIZATION: Log helper with debug mode
   */
  _log(level, message, data = null) {
    if (!this.debug && level !== 'error' && level !== 'warn') return;
    
    const prefix = {
      error: '❌',
      warn: '⚠️',
      info: 'ℹ️',
      debug: '🔍'
    }[level] || '📍';
    
    if (data) {
      console[level](`${prefix} ${message}`, data);
    } else {
      console[level](`${prefix} ${message}`);
    }
  }

  // registerNPC(id, opts) or registerNPC({ id, ...opts })
  // opts: { 
  //   displayName, storyPath, avatar, currentKnot, 
  //   phoneId: 'player_phone' | 'office_phone' | null,  // Which phone this NPC uses
  //   npcType: 'phone' | 'sprite',  // Text-only phone NPC or in-world sprite
  //   eventMappings: { 'event_pattern': { knot, bark, once, cooldown } } 
  // }
  registerNPC(id, opts = {}) {
    // Accept either registerNPC(id, opts) or registerNPC({ id, ...opts })
    let realId = id;
    let realOpts = opts;
    if (typeof id === 'object' && id !== null) {
      realOpts = id;
      realId = id.id;
    }
    if (!realId) throw new Error('registerNPC requires an id');
    
    // Build entry with defaults, but only set phoneId for phone NPCs
    const entry = Object.assign({ 
      id: realId, 
      displayName: realId, 
      metadata: {},
      eventMappings: {},
      npcType: 'phone',  // Default to phone-based NPC
      itemsHeld: []  // Initialize empty inventory for NPC item giving
    }, realOpts);
    // The knot the phone opens on outside a call, kept before any jump moves currentKnot: a voiced call stops voicing there (F20)
    if (entry.homeKnot === undefined) entry.homeKnot = entry.currentKnot || 'start';
    
    // Only set default phoneId for phone NPCs (not person NPCs)
    if (entry.npcType === 'phone' && !entry.phoneId) {
      entry.phoneId = 'player_phone';
    }
    
    // Normalize eventMapping (singular) to eventMappings (plural) for backward compatibility
    if (entry.eventMapping && !entry.eventMappings) {
      console.log(`🔧 Normalizing eventMapping → eventMappings for ${realId}`);
      entry.eventMappings = entry.eventMapping;
      delete entry.eventMapping; // Remove the incorrect property
    }
    
    // Carry runtime fields written by createNPCSprite over from an existing entry,
    // so re-registering (e.g. a later room load) doesn't orphan the live sprite.
    const existingEntry = this.npcs.get(realId);
    if (existingEntry) {
      if (entry._sprite === undefined && existingEntry._sprite !== undefined) {
        entry._sprite = existingEntry._sprite;
      }
      if (!entry.roomId && existingEntry.roomId) {
        entry.roomId = existingEntry.roomId;
      }
      // Conversation runtime state lives on the entry too (phone-chat saves the
      // story position here); a re-registration must not reset a chat in progress.
      for (const field of NPCManager.CONVERSATION_RUNTIME_FIELDS) {
        if (existingEntry[field] !== undefined) entry[field] = existingEntry[field];
      }
    }

    // Visibility set by setVisible (this session, or saved before a reload) wins over
    // the room data's isVisible and behavior.initiallyHidden (N2)
    if (this._npcVisibility.has(realId)) {
      entry.isVisible = this._npcVisibility.get(realId);
    } else if (typeof entry.hiddenIf === 'string' && entry.hiddenIf.trim()) {
      // hiddenIf: a condition on the globals (the eventMapping grammar). When it holds as the
      // NPC registers, the sprite is created hidden, so a second record of an NPC that has
      // moved on never shows even for a frame. Globals are restored before any NPC registers,
      // so a reload evaluates it against the saved state. Only ever hides; a recorded setVisible
      // (above) wins either way.
      let hide = false;
      try { hide = !!safeEvaluateCondition(entry.hiddenIf, {}); } catch (e) { hide = false; }
      if (hide) entry.isVisible = false;
    }

    this.npcs.set(realId, entry);

    // After a reload: the phone thread and story position saved for this NPC
    if (!existingEntry) this._applySavedPhoneState(realId);
    
    // Register in global character registry for speaker resolution
    if (window.characterRegistry) {
      window.characterRegistry.registerNPC(realId, entry);
    }
    
    // Initialize conversation history for this NPC
    if (!this.conversationHistory.has(realId)) {
      this.conversationHistory.set(realId, []);
    }
    
    // Set up event listeners for auto-mapping. A re-registration (e.g. two loads
    // of the NPC's room racing) drops the old listeners first: both copies shared
    // one dedup key, so a "cooldown": 0 mapping fired twice in the same tick (E21).
    if (existingEntry) this._removeEventMappingListeners(realId);
    if (entry.eventMappings && this.eventDispatcher) {
      this._setupEventMappings(realId, entry.eventMappings);
      // A holdWhileGlobal mapping saved before a reload whose NPC registered after the restore
      if (this._restoredGlobalHeldPending.length) this._attachRestoredGlobalHeld(realId);
      // A held conversation saved before a reload whose NPC registered after game_loaded
      if (this._heldLeft?.length && this._heldLeft.some(r => r.npcId === realId)) {
        this._heldLeft = this._heldLeft.filter(r => !(r.npcId === realId && this._resumeHeldRecord(r)));
        this.saveHeldConversations();
      }
    } else if (entry.eventMappings && !this.eventDispatcher) {
      console.error(`❌ ${realId} has eventMappings but eventDispatcher is not available!`);
    }

    // Server trust S7: the bootstrap strips room NPCs, so a reload cannot read this NPC's
    // mappings until its room loads. Now that they are known, let the objectives manager
    // re-run the gated-task reconcile for this NPC (a completeRequires task whose trigger mapping
    // already fired was refused or lost with the in-memory retry queue). Does nothing unless this
    // NPC has mappings and some active task is gated by completeRequires.
    {
      const em = entry.eventMappings;
      const hasMappings = Array.isArray(em) ? em.length > 0 : !!em && typeof em === 'object' && Object.keys(em).length > 0;
      const om = window.objectivesManager;
      if (hasMappings && om?.hasActiveGatedTasks?.()) {
        try { om.reconcileGatedTasks(realId); } catch (_e) { /* never block registration */ }
      }
      // A collect task restored at target may be waiting for this NPC's listener (3.7)
      try { om?.onNpcRegistered?.(realId); } catch (_e) { /* never block registration */ }
    }

    // Timed messages and conversations are scheduled once per NPC; a
    // re-registration would otherwise queue (and deliver) a second copy.
    // A room built for preload is dormant: its timers start at the room's first wake, which keeps the
    // timing a phone NPC had before preload (room preload S3a, S2 R1 m9). Not held: phone-chat contact
    // lists and the phone NPCs themselves stay awake; only these timers wait.
    // Outdoor load-ahead holds them too: a room loaded two steps out starts nothing until it is next to the player.
    const timerHeld = !existingEntry && (window.roomDormancy?.isNpcHeld?.(entry) === true
      || window.outdoorRooms?.isAheadHeld?.(entry.roomId) === true);
    const startTimers = () => {
    if (entry.timedMessages && Array.isArray(entry.timedMessages)) {
      entry.timedMessages.forEach((msg, msgIndex) => {
        this.scheduleTimedMessage({
          id: `npc:${realId}:${msgIndex}`,
          npcId: realId,
          text: msg.message,
          delay: msg.delay,
          phoneId: entry.phoneId,
          waitForEvent: msg.waitForEvent || null,
          skipIfGlobal: msg.skipIfGlobal || null,
          deliverWhileTalking: msg.deliverWhileTalking === true,
          urgent: msg.urgent === true,
          overMinigame: msg.overMinigame === true
        });
      });
      console.log(`[NPCManager] Scheduled ${entry.timedMessages.length} timed messages for ${realId}`);
    }

    // Schedule timed conversations if any are defined
    if (entry.timedConversation) {
      this.scheduleTimedConversation({
        npcId: realId,
        targetKnot: entry.timedConversation.targetKnot,
        delay: entry.timedConversation.delay,
        background: entry.timedConversation.background, // Optional background image
        waitForEvent: entry.timedConversation.waitForEvent || null,
        skipIfGlobal: entry.timedConversation.skipIfGlobal || null,
        setGlobalOnStart: entry.timedConversation.setGlobalOnStart || null,
        disableClose: entry.timedConversation.disableClose === true,
        voiced: entry.timedConversation.voiced === true,
        callLabel: entry.timedConversation.callLabel || null,
        onHangUp: entry.timedConversation.onHangUp,
        // An incoming call that rings (plan 3.1); not for a video call
        ring: entry.timedConversation.ring || null,
        // A video call, as an event mapping's conversationMode "video-call" opens one
        videoCall: entry.timedConversation.videoCall === true || entry.timedConversation.conversationMode === 'video-call',
        videoLabel: entry.timedConversation.videoLabel || null,
        participantTag: entry.timedConversation.participantTag || null
      });
      console.log(`[NPCManager] Scheduled timed conversation for ${realId} to knot: ${entry.timedConversation.targetKnot}`);
    }
    };
    if (timerHeld) {
      if (!this._heldTimers) this._heldTimers = new Map();
      const list = this._heldTimers.get(entry.roomId) || [];
      startTimers.npcId = realId;   // so a discard can start the timers of an NPC it keeps (phone NPCs)
      list.push(startTimers);
      this._heldTimers.set(entry.roomId, list);
    } else if (!existingEntry) {
      startTimers();
    }
    this._watchShownName(entry);

    return entry;
  }

  getNPC(id) {
    return this.npcs.get(id) || null;
  }

  /**
   * The name the player sees for a contact now (its `shownName` until the story sets the
   * global, else displayName || id). Read at draw time; displayName is never changed.
   * The phone, ringer and bark UIs call this rather than importing the helper, so the
   * tests that load those files with stubbed imports keep working unchanged.
   * @param {Object|string} npcOrId
   * @returns {string}
   */
  contactShownName(npcOrId) {
    const npc = typeof npcOrId === 'string' ? (this.getNPC(npcOrId) || { id: npcOrId }) : npcOrId;
    return contactShownName(npc, (typeof window !== 'undefined' && window.gameState?.globalVariables) || {});
  }

  /** True while the contact's real name (and face) is hidden by its `shownName` setting. */
  contactNameHidden(npcOrId) {
    const npc = typeof npcOrId === 'string' ? this.getNPC(npcOrId) : npcOrId;
    return contactNameHidden(npc, (typeof window !== 'undefined' && window.gameState?.globalVariables) || {});
  }

  /**
   * True once the story has named a contact that has a `shownName` setting. Such a contact's calls
   * show the name from then on, `withheld` or not; without the setting a withheld call never does.
   */
  contactNamed(npcOrId) {
    const npc = typeof npcOrId === 'string' ? this.getNPC(npcOrId) : npcOrId;
    return !!contactShownNameGlobal(npc) && !this.contactNameHidden(npc);
  }

  /**
   * A contact with `shownName` registered: once per `until` global, redraw what is open when
   * the story sets it (the contact list, the open thread's header, the ringer). A reload
   * needs nothing: the first draw reads the restored globals.
   */
  _watchShownName(entry) {
    const name = contactShownNameGlobal(entry);
    if (!name || entry.npcType !== 'phone' || !this.eventDispatcher?.on) return;
    if (!this._shownNameWatched) this._shownNameWatched = new Set();
    if (this._shownNameWatched.has(name)) return;
    this._shownNameWatched.add(name);
    this.eventDispatcher.on(`global_variable_changed:${name}`, (data) => {
      if (!data?.value) return;
      this._repaintShownNames(name);
    });
  }

  _repaintShownNames(globalName) {
    if (typeof window === 'undefined') return;
    const ids = [];
    for (const npc of this.npcs.values()) if (contactShownNameGlobal(npc) === globalName) ids.push(npc.id);
    if (!ids.length) return;
    scheduleContactListRefresh();
    for (const el of globalThis.document?.querySelectorAll?.('[data-shown-name-of]') || []) {
      if (ids.includes(el.dataset.shownNameOf)) el.textContent = this.contactShownName(el.dataset.shownNameOf);
    }
    try {
      const open = window.MinigameFramework?.currentMinigame;
      const ui = open && !open._ending ? open.ui : null;
      // Every named id: the open thread may hold their speaker lines without being theirs
      if (ui && ui.currentView === 'conversation') for (const id of ids) ui.refreshContactName?.(id);
      if (open?.refreshShownName) open.refreshShownName(ids);
    } catch (e) { /* the next draw reads the new name */ }
    try { window.phoneRinger?.tick?.(); } catch (e) { /* the ringer redraws on its next tick */ }
  }

  /**
   * Check if any NPC in a room should trigger person-chat instead of lockpicking
   * Considers NPC line-of-sight and facing direction
   * Returns the NPC if one should handle lockpick_used_in_view with person-chat
   * Otherwise returns null
   */
  shouldInterruptLockpickingWithPersonChat(roomIdOrIds, playerPosition = null, lockable = null) {
    // One room id or several (lockpick-catch.js passes the player's room and the lock's room)
    const roomIds = (Array.isArray(roomIdOrIds) ? roomIdOrIds : [roomIdOrIds]).filter(Boolean);
    if (roomIds.length === 0) return null;
    const roomId = roomIds.join(',');

    // In a fight the catch chat would be held until it is over (_combatHold), so stopping the pick left the
    // player with a lock that did nothing (m03 office door, Terry chasing). A pick goes ahead; whether a lock
    // can be started at all with someone on you is unlock-system.js refuseForFight's call.
    if (this._combatHold()) return null;
    
    console.log(`👁️ [LOS CHECK] shouldInterruptLockpickingWithPersonChat: roomId="${roomId}", playerPos=${playerPosition ? `(${playerPosition.x.toFixed(0)}, ${playerPosition.y.toFixed(0)})` : 'null'}`);
    
    for (const npc of this.npcs.values()) {
      // NPC must be in the specified room and be a 'person' type NPC
      if (!roomIds.includes(npc.roomId) || npc.npcType !== 'person') continue;
      // A dormant (previewed) room's NPCs see nothing (room preload plan 15)
      if (window.roomDormancy?.isNpcDormant?.(npc.id)) continue;
      
      // Hidden or KO'd NPCs see nothing
      if (window.npcHostileSystem?.isNPCKO?.(npc.id)) continue;
      const losSprite = npc._sprite || npc.sprite;
      if (losSprite && (losSprite.visible === false || losSprite.active === false)) continue;
      if (npc.isVisible === false) continue;
      
      console.log(`👁️ [LOS CHECK] Checking NPC: "${npc.id}" (room: ${npc.roomId}, type: ${npc.npcType})`);
      
      // Check if NPC has lockpick_used_in_view event mapping with person-chat
      if (npc.eventMappings && Array.isArray(npc.eventMappings)) {
        const lockpickMappings = [];
        npc.eventMappings.forEach((mapping, index) => {
          if (mapping?.eventPattern === 'lockpick_used_in_view' &&
              mapping.conversationMode === 'person-chat') {
            lockpickMappings.push({ mapping, index });
          }
        });

        if (lockpickMappings.length === 0) {
          console.log(`👁️ [LOS CHECK]   ✗ NPC has no lockpick_used_in_view mapping`);
          continue;
        }

        // Only interrupt if one of those mappings would actually fire now (E4).
        // Otherwise the pick was swallowed: no minigame and no conversation.
        // The payload matches what lockpick-catch emits.
        // `lockable` lets a mapping condition test which lock is being picked (data.lockable.scenarioData.id).
        const gateEventData = { npcId: npc.id, roomId: npc.roomId, lockable, timestamp: Date.now() };
        const firing = lockpickMappings.find(({ mapping, index }) =>
          this._mappingWouldFire(npc.id, 'lockpick_used_in_view',
            this._buildMappingConfig(mapping, index), gateEventData).fire);
        if (!firing) {
          console.log(`👁️ [LOS CHECK]   ✗ lockpick_used_in_view mapping won't fire now (cooldown, condition or limit) - pick goes ahead`);
          continue;
        }

        console.log(`👁️ [LOS CHECK]   ✓ NPC has lockpick_used_in_view→person-chat mapping`);
        
        // Check LOS configuration
        const losConfig = npc.los || {
          enabled: true,
          range: 300,    // Default detection range
          angle: 120     // Default 120° field of view
        };
        
        // If player position provided, check if player is in LOS
        if (playerPosition) {
          // Get detailed information for debugging
          // Try to get sprite from npc._sprite (how it's stored), then npc.sprite, then npc position
          const sprite = npc._sprite || npc.sprite;
          const npcPos = (sprite && typeof sprite.getCenter === 'function') ? 
            sprite.getCenter() : 
            { x: npc.x ?? 0, y: npc.y ?? 0 };
          
          console.log(`👁️ [LOS CHECK]   npcPos: ${npcPos ? `(${npcPos.x}, ${npcPos.y})` : 'NULL'}, losConfig: range=${losConfig.range}, angle=${losConfig.angle}`);
          
          // Ensure npcPos is valid before using
          if (npcPos && npcPos.x !== undefined && npcPos.y !== undefined && 
              !Number.isNaN(npcPos.x) && !Number.isNaN(npcPos.y)) {
            const distance = Math.sqrt(
              Math.pow(playerPosition.x - npcPos.x, 2) + 
              Math.pow(playerPosition.y - npcPos.y, 2)
            );
            
            // Calculate angle to player
            const angleRad = Math.atan2(playerPosition.y - npcPos.y, playerPosition.x - npcPos.x);
            const angleToPlayer = (angleRad * 180 / Math.PI + 360) % 360;
            
            // Get NPC facing direction for debugging
            const npcFacing = getNPCFacingDirection(npc);
            
            const inLOS = isInLineOfSight(npc, playerPosition, losConfig);
            console.log(`👁️ [LOS CHECK]   NPC Facing: ${npcFacing.toFixed(1)}°, Distance: ${distance.toFixed(1)}px (range: ${losConfig.range}), Angle: ${angleToPlayer.toFixed(1)}° (FOV: ${losConfig.angle}°), LOS: ${inLOS}`);
            
            if (!inLOS) {
              console.log(
                `👁️ NPC "${npc.id}" CANNOT see player\n` +
                `   Position: NPC(${npcPos.x.toFixed(0)}, ${npcPos.y.toFixed(0)}) → Player(${playerPosition.x.toFixed(0)}, ${playerPosition.y.toFixed(0)})\n` +
                `   Distance: ${distance.toFixed(1)}px (range: ${losConfig.range}px) ${distance > losConfig.range ? '❌ TOO FAR' : '✅ in range'}\n` +
                `   Angle to Player: ${angleToPlayer.toFixed(1)}° (FOV: ${losConfig.angle}°)`
              );
              continue;
            }
          } else {
            console.log(`👁️ [LOS CHECK]   Position invalid, checking LOS anyway...`);
            if (!isInLineOfSight(npc, playerPosition, losConfig)) {
              // Position unavailable but still check LOS detection
              continue;
            }
          }
        }
        
        console.log(`�🚫 INTERRUPTING LOCKPICKING: NPC "${npc.id}" in room "${roomId}" can see player and has person-chat mapped to lockpick event`);
        return npc;
      }
    }
    
    return null;
  }

  // Set bark system (can be set after construction)
  setBarkSystem(barkSystem) {
    this.barkSystem = barkSystem;
  }

  // Add a message to conversation history (internal method)
  addMessageToHistory(npcId, type, text) {
    if (!this.conversationHistory.has(npcId)) {
      this.conversationHistory.set(npcId, []);
    }
    const timestamp = Date.now();
    this.conversationHistory.get(npcId).push({
      type,
      text,
      timestamp,
      ...this._gameTimeAt(timestamp),
      choiceText: null
    });
    this._log('debug', `Added ${type} message to ${npcId} history:`, text);
  }

  // Public API: Add a message with full metadata (used by external systems)
  addMessage(npcId, type, text, metadata = {}) {
    if (!this.conversationHistory.has(npcId)) {
      this.conversationHistory.set(npcId, []);
    }
    // An ink line written as the player's ("You: …") is stored as theirs (U3)
    ({ type, text } = classifyPhoneLine(type, text));
    const message = {
      type,
      text,
      timestamp: Date.now(),
      read: type === 'player' || type === 'narrator', // Player and narration lines are automatically read
      ...metadata
    };
    // Stamp the game time it arrived at (a backdated timestamp, e.g. a preload, is
    // backdated in game time too), unless the caller gave one
    if (!Number.isFinite(message.gameTime)) Object.assign(message, this._gameTimeAt(message.timestamp));
    if (type === 'player' || type === 'narrator') message.read = true;
    this.conversationHistory.get(npcId).push(message);
    this._log('debug', `Added ${type} message to ${npcId}:`, text);
    scheduleContactListRefresh();
  }

  /**
   * Whether a `call` entry's `when` holds now (plan 3.2): the event-mapping grammar over
   * `globalVars.` terms joined by `&&`. A condition that cannot be evaluated does not hold.
   * @param {string|null} when
   * @returns {boolean}
   */
  callConditionHolds(when) {
    if (!when) return true;
    try { return !!safeEvaluateCondition(String(when), {}); } catch (e) { return false; }
  }

  /**
   * Whether a ring's opt-in `ring.ringWhile` still holds while its call is queued or ringing (plan
   * 2.3). Like a held bark, the condition is re-run so a global that has changed since the ring was
   * offered can drop it. `ringWhile` is written in the `call.when` / `callbackWhen` grammar
   * (`globalVars.*` terms joined by `&&`, including `!globalVars.x`). Returns true (keep ringing)
   * unless it can confidently say the condition is now false. M1 R4: this re-checks only the author's
   * opt-in `ringWhile`, never a mapping's trigger `condition`, so typing a trigger-time guard never
   * silently drops a call.
   * @param {string|null} condition
   * @returns {boolean}
   */
  ringConditionHolds(condition) {
    if (!condition || typeof condition !== 'string' || !condition.trim()) return true;
    if (condition.includes('||')) return true;   // only plain && chains are split safely
    // Re-check the terms that read only globals (`globalVars.x`, `!globalVars.x`, `globalVars.x !== true`);
    // anything else is left holding (a stray non-global term keeps the ring rather than dropping it).
    const LITERALS = new Set(['true', 'false', 'null', 'undefined']);
    const globalOnly = (t) => {
      if (!/globalVars\.[A-Za-z_$]/.test(t)) return false;
      const rest = t.replace(/globalVars\.[A-Za-z_$][\w$]*/g, ' ').replace(/(['"])(?:\\.|(?!\1)[^\\])*\1/g, ' ');   // not `.`, so a backslash can only start `\\.`: keeps the alternatives disjoint: linear on a run of backslashes
      return (rest.match(/[A-Za-z_$][\w$]*/g) || []).every((id) => LITERALS.has(id));
    };
    const kept = condition.split('&&').map((t) => t.trim()).filter(Boolean).filter(globalOnly);
    if (!kept.length) return true;
    try { return !!safeEvaluateCondition(kept.join(' && '), {}); } catch (e) { return true; }
  }

  /**
   * Add a call row to a contact's thread (plan 2.6): `{ type: 'call', callEvent, text, timestamp,
   * read }` with fixed plain text. Only the ringer's outcomes call this (never a pretext call or a
   * legacy voiced mapping). A missed call is unread; the others are read.
   * @param {string} npcId
   * @param {'missed'|'incoming'|'outgoing'|'no_answer'|'voicemail'} callEvent
   * @param {{ seconds?: number, withheld?: boolean, attempt?: string, fold?: string[] }} [opts] `attempt`
   *   is the ringer's id of the call that wrote the row (kept as `callAttempt`); `fold` names the attempts
   *   a finished replay replaces: their call rows go from the thread first, so one story call is one row.
   *   Removing rows cannot go as a delta, so the thread is flagged to be sent whole.
   * @returns {Object|null} the row, or null for an unknown event or contact
   */
  addCallRow(npcId, callEvent, opts = {}) {
    if (!this.npcs.has(npcId)) return null;
    // The row says what the player could see when the call was logged: a later naming leaves it as it was
    const withheld = opts.withheld === true && !this.contactNamed(npcId);
    const mss = (sec) => {
      const n = Math.max(0, Math.min(359999, Math.floor(Number(sec) || 0)));
      return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
    };
    // Under a second reads as nothing: say so rather than "0:00" (rows already saved keep their text)
    const lasted = (sec) => (mss(sec) === '0:00' ? 'ended straight away' : mss(sec));
    let text;
    switch (callEvent) {
      case 'missed': text = withheld ? 'Missed call: No caller ID' : 'Missed call'; break;
      case 'incoming': text = withheld ? 'Call: No caller ID' : `Incoming call, ${lasted(opts.seconds)}`; break;
      case 'outgoing': text = `Outgoing call, ${lasted(opts.seconds)}`; break;
      case 'no_answer': text = opts.busy === true ? 'Busy' : 'No answer'; break;   // the event stays no_answer
      case 'voicemail': text = 'Voicemail'; break;
      default: return null;
    }
    if (!this.conversationHistory.has(npcId)) this.conversationHistory.set(npcId, []);
    const timestamp = Date.now();
    const row = { type: 'call', callEvent, text, timestamp, ...this._gameTimeAt(timestamp), read: callEvent !== 'missed' };
    const history = this.conversationHistory.get(npcId);
    if (typeof opts.attempt === 'string' && NPCManager.PHONE_CALL_ATTEMPT_FORMAT.test(opts.attempt)) row.callAttempt = opts.attempt;
    const folded = [];
    if (Array.isArray(opts.fold) && opts.fold.length) {
      for (let i = history.length - 1; i >= 0; i--) {
        const old = history[i];
        if (old && old.type === 'call' && typeof old.callAttempt === 'string' && opts.fold.includes(old.callAttempt)) {
          history.splice(i, 1);
          folded.push(old);
        }
      }
      if (folded.length) this._phoneNeedsWhole.add(npcId);
    }
    // Ringing again and again without an answer is one line, not a column of them
    const last = history[history.length - 1];
    if (callEvent === 'no_answer' && last?.type === 'call' && last.callEvent === 'no_answer' && last.text === text) return last;
    history.push(row);
    // The thread is open on screen: draw the row now and count it as seen
    const open = typeof window !== 'undefined' ? window.MinigameFramework?.currentMinigame : null;
    if (open && open._sceneType === 'phone-chat' && open.currentNPCId === npcId && typeof open.ui?.addMessage === 'function') {
      try { open.ui.addMessage('call', text, true, row); row.read = true; } catch (e) { /* the row stays in the thread */ }
    }
    // The contact list is showing: its row takes the new call line (coalesced with other rows this tick)
    scheduleContactListRefresh();
    const phoneId = this.npcs.get(npcId)?.phoneId;
    if (typeof window !== 'undefined' && window.updatePhoneBadge && phoneId) {
      try { window.updatePhoneBadge(phoneId); } catch (e) { /* inventory not ready yet */ }
    }
    return row;
  }

  /**
   * A voicemail (plan 2.6): run the contact's voicemail knot silently into its thread (the Voicemail
   * row, then its lines, unread; the thread then rests on its home knot). Runs one at a time per
   * contact. Toast "New voicemail from <name>" unless `quiet` (a reload) or `withheld`
   * ("New voicemail"). Resolves to whether the knot ran.
   *
   * While the contact's own thread is the open phone-chat the run is held until
   * `conversation_closed:<npcId>`: that thread holds its own copy of the story and its next save would
   * overwrite the voicemail's (A6 R1 M1). The thread is checked again after the story loads, just
   * before anything is written. Until it runs, the voicemail is saved in the contact's slot, so a
   * reload delivers it (quietly) too.
   * @param {string} npcId
   * @param {string} knot
   * @param {{ withheld?: boolean, quiet?: boolean }} [opts]
   * @returns {Promise<boolean>}
   */
  runVoicemail(npcId, knot, opts = {}) {
    const npc = this.npcs.get(npcId);
    if (!npc || typeof knot !== 'string' || !knot) return Promise.resolve(false);
    if (!this._voicemailRuns) this._voicemailRuns = new Map();
    const ringer = typeof window !== 'undefined' ? window.phoneRinger : null;
    const hold = ringer?.holdVoicemail?.(npcId, { knot, withheld: opts.withheld === true }) || null;
    const run = async () => {
      try {
        const maxTries = 20;
        for (let attempt = 0; attempt < maxTries; attempt++) {
          await this._whileThreadOpen(npcId);
          const { Conversation, InkEngine, processGameActionTags } = await this._voicemailDeps();
          if (!this._threadOpenOn(npcId)) this._flushRingHeld(npcId);
          const result = await Conversation.runVoicemail(npc, this, new InkEngine(npcId), knot, {
            withheld: opts.withheld === true,
            isBlocked: () => this._threadOpenOn(npcId),
            applyTags: (tags, conversation) => processGameActionTags(tags, null,
              { npcId, engine: conversation?.engine || null }),
          });
          if (result.blocked) continue;   // the thread opened while the story loaded: wait for its close and run afresh
          if (!result.ran) return false;
          // No toast once the phone is closed or suspended for the ending (A6 R2 n3)
          const phoneGone = !!(ringer?.isClosed?.() || ringer?.isSuspended?.());
          if (!opts.quiet && !phoneGone && typeof window !== 'undefined' && window.showNotification) {
            const text = () => {
              const name = opts.withheld && !this.contactNamed(npc) ? null : (contactShownNameGlobal(npc) ? this.contactShownName(npc) : npc.displayName);
              return name ? `New voicemail from ${name}` : 'New voicemail';
            };
            // A contact with shownName: the held toast works its name out again when shown
            if (contactShownNameGlobal(npc)) window.showNotification(text(), 'info', 'Phone', 5000, { refresh: () => ({ message: text() }) });
            else window.showNotification(text(), 'info', 'Phone');
          }
          return true;
        }
        // Never dropped silently (A6 R2 n4): the thread kept opening. Logged; the slot forgets it with the hold.
        console.warn(`[NPCManager] voicemail "${knot}" for ${npcId} not delivered after ${maxTries} blocked tries`);
        return false;
      } catch (e) {
        console.error('[NPCManager] voicemail failed', e);
        return false;
      } finally {
        if (hold) ringer?.releaseVoicemail?.(npcId, hold);
      }
    };
    const previous = this._voicemailRuns.get(npcId) || Promise.resolve();
    const next = previous.then(run, run);
    this._voicemailRuns.set(npcId, next);
    next.finally(() => { if (this._voicemailRuns.get(npcId) === next) this._voicemailRuns.delete(npcId); });
    return next;
  }

  /**
   * True while this contact's thread is the open phone-chat (its minigame holds its own copy of the story).
   * `isConversationActive` is not asked (A6 R2 m1): it is false while the thread loads and once its story
   * has ended, and the thread is on screen with its own copy of the story in both. It does ask for
   * `conversation` (A6 R3 n-a): until it exists (intro preload, an outgoing dial) the thread's close
   * emits nothing, so a hold there would never be released.
   */
  _threadOpenOn(npcId) {
    const open = typeof window !== 'undefined' ? window.MinigameFramework?.currentMinigame : null;
    return !!open && open._sceneType === 'phone-chat' && open.currentNPCId === npcId
      && !open._ending && !!open.conversation;
  }

  /** Resolves at once when the contact's thread is not open, else when conversation_closed:<npcId> fires. */
  _whileThreadOpen(npcId) {
    if (!this._threadOpenOn(npcId)) return Promise.resolve();
    const dispatcher = typeof window !== 'undefined' ? window.eventDispatcher : null;
    if (!dispatcher?.on) return Promise.resolve();
    return new Promise((resolve) => {
      const eventName = `conversation_closed:${npcId}`;
      const onClosed = () => { dispatcher.off?.(eventName, onClosed); resolve(); };
      dispatcher.on(eventName, onClosed);
    });
  }

  /** The modules a voicemail run needs (loaded on first use; a test replaces this to supply its own copies). */
  async _voicemailDeps() {
    const [conversationModule, inkModule, helpers] = await Promise.all([
      import('../minigames/phone-chat/phone-chat-conversation.js'),
      import('./ink/ink-engine.js'),
      import('../minigames/helpers/chat-helpers.js'),
    ]);
    return { Conversation: conversationModule.default, InkEngine: inkModule.default,
      processGameActionTags: helpers.processGameActionTags };
  }

  /** { gameTime } for a wall-clock time, or {} when there's no game clock yet. */
  _gameTimeAt(timestamp) {
    const clock = typeof window !== 'undefined' ? window.gameClock : null;
    if (!clock || typeof clock.elapsedMs !== 'function') return {};
    const now = Date.now();
    const at = Number.isFinite(timestamp) ? timestamp : now;
    return { gameTime: clock.elapsedMs(now) - (now - at) };
  }

  // Get conversation history for an NPC
  getConversationHistory(npcId) {
    return this.conversationHistory.get(npcId) || [];
  }

  // Clear conversation history for an NPC
  clearConversationHistory(npcId) {
    this._phoneNeedsWhole.add(npcId);
    this.conversationHistory.set(npcId, []);
  }

  // Get all NPCs for a specific phone (only returns phone-type NPCs)
  getNPCsByPhone(phoneId) {
    return Array.from(this.npcs.values()).filter(npc => 
      npc.npcType === 'phone' && npc.phoneId === phoneId
    );
  }

  // Get total unread message count for a phone
  getTotalUnreadCount(phoneId, allowedNpcIds = null) {
    let npcs = this.getNPCsByPhone(phoneId);
    
    // Filter to only allowed NPCs if specified. Same rule as the contact list
    // (phone-chat-ui.js populateContactList): a contact outside npcIds is listed
    // once it has a thread, so its unread texts count too.
    if (allowedNpcIds && allowedNpcIds.length > 0) {
      npcs = npcs.filter(npc => allowedNpcIds.includes(npc.id) ||
        this.getConversationHistory(npc.id).length > 0);
    }

    let totalUnread = 0;
    
    for (const npc of npcs) {
      const history = this.getConversationHistory(npc.id);
      const unreadCount = history.filter(msg => !msg.read &&
        (msg.type === 'npc' || (msg.type === 'call' && msg.callEvent === 'missed'))).length;
      totalUnread += unreadCount;
    }
    
    return totalUnread;
  }

  /** One event reaching one mapping: what each listener runs (and a row the scene hold refused, run again). */
  _dispatchMapping(npcId, eventPattern, config, eventData) {
    this._stampRoomEnteredDispatch(eventPattern, eventData);
    if (config.delayMs > 0) {
      this._scheduleDelayedMapping(npcId, eventPattern, config, eventData);
      return;
    }
    this._handleEventMapping(npcId, eventPattern, config, eventData);
  }

  // Set up event listeners for an NPC's event mappings
  _setupEventMappings(npcId, eventMappings) {
    if (!this.eventDispatcher) return;
    
    console.log(`📋 Setting up event mappings for ${npcId}:`, eventMappings);

    const mappingsArray = this._normalizeEventMappings(eventMappings);

    for (const [mappingIndex, mapping] of mappingsArray.entries()) {
      const eventPattern = mapping.eventPattern;
      const config = this._buildMappingConfig(mapping, mappingIndex);

      console.log(`  📌 Registering listener for event: ${eventPattern} → ${config.knot}`);

      const listener = (eventData) => this._dispatchMapping(npcId, eventPattern, config, eventData);

      // Register listener with event dispatcher
      this.eventDispatcher.on(eventPattern, listener);

      // Track listener for cleanup
      if (!this.eventListeners.has(npcId)) {
        this.eventListeners.set(npcId, []);
      }
      this.eventListeners.get(npcId).push({ pattern: eventPattern, listener, config });
      if (this._isKnotBark(npcId, config)) this._preloadKnotBark(npcId);
    }

    console.log(`✅ Registered ${mappingsArray.length} event mappings for ${npcId}`);
  }

  /** Does this mapping answer with a bark from an ink knot (no text of its own, no conversation)? */
  _isKnotBark(npcId, config) {
    const npc = this.npcs.get(npcId);
    return !!(config?.knot && !config.bark && !config.message && !config.conversationMode
      && npc?.npcType === 'person' && npc.storyPath);
  }

  /**
   * The story JSON if either cache has it: ours, or the room loader's (npcLazyLoader fetches each
   * room's stories before it registers the NPCs; without this the preload fetched them again:
   * UX slice 5 R4 n3). A loader copy is put in ours. Null when neither has it.
   */
  _storyFromLoader(storyPath) {
    if (!storyPath) return null;
    if (this.storyCache.has(storyPath)) return this.storyCache.get(storyPath);
    let cached = null;
    try { cached = (typeof window !== 'undefined' ? window.npcLazyLoader?.getCachedStory?.(storyPath) : null) || null; } catch (e) { cached = null; }
    if (cached) this.storyCache.set(storyPath, cached);
    return cached;
  }

  /**
   * Fetch the NPC's story and import the InkEngine class in the background, once, so the first
   * knot bark runs with no await and a gate refusal it answers in view is marked in time: without
   * it the door showed its notification over her bubble (R3 n4). Read only: the ink endpoint and
   * the story cache. The engine itself is still built on first use (so a conversation that opens
   * first keeps getInkEngine's global-variable sync). Failures are ignored: the bark then loads
   * as before.
   */
  _preloadKnotBark(npcId) {
    if (this.preloadKnotBarks === false) return null;
    const npc = this.npcs.get(npcId);
    if (!npc?.storyPath) return null;
    if (!this._knotPreloads) this._knotPreloads = new Map();
    if (this._knotPreloads.has(npc.storyPath)) return this._knotPreloads.get(npc.storyPath);
    const p = (async () => {
      try {
        await loadInkEngineClass();
        if (this._storyFromLoader(npc.storyPath) || typeof fetch !== 'function') return;
        const gameId = typeof window !== 'undefined' ? window.breakEscapeConfig?.gameId : null;
        const endpoint = gameId ? `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npcId)}` : npc.storyPath;
        const response = await fetch(endpoint);
        if (!response.ok) return;
        const storyJson = await response.json();
        if (!this.storyCache.has(npc.storyPath)) this.storyCache.set(npc.storyPath, storyJson);
      } catch (e) { /* the bark loads it on first use */ }
    })();
    this._knotPreloads.set(npc.storyPath, p);
    return p;
  }

  /**
   * A mapping with `delayMs` fires that long after its event, not at once (m08 E15:
   * let the player look round a room before the scene opens). The checks run twice:
   * now, so a handler that couldn't fire schedules nothing, and again when the delay
   * is up (_handleEventMapping), so a condition that has stopped holding (a
   * `globalVars.x` term) cancels it. One delay per handler is pending at a time; a
   * repeat of the event meanwhile is ignored. When the delay is up while a minigame
   * or conversation is open, it waits for that to close rather than cutting it off.
   */
  /**
   * Whether a delayed mapping may fire while a minigame is open (ca20 E6): its fireDuringMinigame
   * flag is set and it opens nothing: no conversationMode, ring, openMinigame or endingCheck, and
   * no confirm_action, open_wifi_panel or show_end_screen action. Any other mapping keeps waiting.
   */
  static firesDuringMinigame(config) {
    if (!config || config.fireDuringMinigame !== true) return false;
    return NPCManager.opensNothing(config);
  }

  /**
   * Whether a mapping opens nothing: no conversationMode, ring, openMinigame or endingCheck, and no
   * confirm_action, open_wifi_panel or show_end_screen action. A bark mapping is one that opens nothing.
   */
  static opensNothing(config) {
    if (!config) return false;
    if (config.conversationMode || config.ring || config.openMinigame || config.endingCheck === true) return false;
    const opening = ['confirm_action', 'open_wifi_panel', 'show_end_screen', 'open_rite'];
    if (Array.isArray(config.actions) && config.actions.some(a => a && opening.includes(a.type))) return false;
    return true;
  }

  /** Whether a mapping can speak a line (a bark, message or knot). A setVisible or set_global beat cannot. */
  static canBark(config) {
    return !!(config && (config.bark || config.message || config.knot));
  }

  /** Longest delay a parked bark mapping may have and still count as a reaction (B1). */
  static REACTION_MARK_MAX_DELAY_MS = 5000;

  /** Reactions due: marks parked behind a minigame plus tokens fired and not yet heard (B1). Read by ending-check. */
  dueReactions() {
    let n = 0;
    for (const set of this._dueMarks.values()) n += set.size;
    for (const set of this._reactionTokens.values()) n += set.size;
    return n;
  }

  /**
   * B1 m2/m3: true while a tagged reaction's voice is actually playing (the bark system sets
   * token.voicePlaying), so the end question may wait longer than its base cap for a long line.
   */
  reactionVoicePlaying() {
    for (const set of this._reactionTokens.values()) for (const t of set) if (t.voicePlaying) return true;
    return false;
  }

  /** B1 m2: settle every live token and drop every mark, so a stuck reaction taxes no later ask. */
  expireReactions(reason = 'expired') {
    this._dueMarks.clear();
    for (const set of [...this._reactionTokens.values()]) for (const t of [...set]) t.settle(reason);
    this._reactionTokens.clear();
  }

  _addDueMark(npcId, eventKey) {
    if (!this._dueMarks.has(npcId)) this._dueMarks.set(npcId, new Set());
    this._dueMarks.get(npcId).add(eventKey);
  }

  _removeDueMark(npcId, eventKey) {
    const set = this._dueMarks.get(npcId);
    if (!set) return false;
    const had = set.delete(eventKey);
    if (set.size === 0) this._dueMarks.delete(npcId);
    return had;
  }

  /** A reaction token: settle() is idempotent and removes it from the NPC's set. */
  _makeReactionToken(npcId) {
    const set = this._reactionTokens.get(npcId) || new Set();
    this._reactionTokens.set(npcId, set);
    const token = {
      id: ++this._reactionSeq, npcId, claimed: false, settled: false,
      claim: () => { token.claimed = true; },
      settle: (reason) => {
        if (token.settled) return;
        token.settled = true;
        const live = this._reactionTokens.get(npcId);
        if (live) { live.delete(token); if (live.size === 0) this._reactionTokens.delete(npcId); }
        console.log(`[npc] reaction ${npcId} settled: ${reason}`);
      }
    };
    set.add(token);
    return token;
  }

  _clearReactions(npcId, reason) {
    this._dueMarks.delete(npcId);
    const tokens = this._reactionTokens.get(npcId);
    if (tokens) for (const t of [...tokens]) t.settle(reason);
    this._reactionTokens.delete(npcId);
  }

  _scheduleDelayedMapping(npcId, eventPattern, config, eventData) {
    const check = this._mappingWouldFire(npcId, eventPattern, config, eventData);
    if (!check.fire) {
      console.log(`⏭️ Not scheduling ${eventPattern} for ${npcId}: ${check.reason}`);
      return;
    }
    if (!this._delayedMappings.has(npcId)) this._delayedMappings.set(npcId, new Map());
    const pending = this._delayedMappings.get(npcId);
    if (pending.has(check.eventKey)) return;

    const parkedKey = `${npcId}\u0000${check.eventKey}`;
    // B1: a bark mapping armed while a minigame is open is a reaction the end question waits for
    const reactionCandidate = NPCManager.opensNothing(config) && NPCManager.canBark(config);
    const fire = () => {
      // A ring mapping does not wait for the minigame to close: the ringer's table decides (2.9).
      // Nor does an interrupt video call: it goes on to _queueScriptedConversation, which
      // closes the open minigame (or queues behind a scripted conversation).
      const cutsIn = config.interrupt === true && config.conversationMode === 'video-call';
      // fireDuringMinigame: a mapping that only writes globals or barks does not wait for the open minigame
      const passesMinigame = NPCManager.firesDuringMinigame(config);
      if (!config.ring && !cutsIn && !passesMinigame && window.MinigameFramework?.currentMinigame) {
        if (reactionCandidate && !(config.whenPerceivable && window.askCue && !window.askCue.perceivable(npcId))) this._addDueMark(npcId, check.eventKey);
        // P139: kept in the order it came due, so the minigame's close releases them in that order
        if (!this._parkedDelayed.has(parkedKey)) this._parkedDelayed.set(parkedKey, { seq: ++this._parkedSeq, npcId, eventKey: check.eventKey, pending, fire });
        pending.set(check.eventKey, setTimeout(fire, NPCManager.DELAYED_MAPPING_RETRY_MS));
        return;
      }
      // P139: the first parked mapping to see the minigame gone runs every parked one (this one too) in due order,
      // rather than each on its own poll half a second apart
      if (!this._releasingParked && this._parkedDelayed.has(parkedKey)) { this._releaseParkedDelayed(); return; }
      // A dormant NPC (a previewed room nobody has entered) is never perceivable, so the two gates below would
      // poll until wake and hold the mapping's state half with it. Skip them: _handleEventMapping runs the state
      // effects on time and holds the agency half, which goes through the gates again at wake (plan 15 rule 1).
      const dormant = window.roomDormancy?.isNpcDormant?.(npcId) === true;
      // An ask the player could not see or hear waits (no conversation open, the colleague on camera or in the room)
      if (!dormant && config.whenPerceivable && window.askCue && !window.askCue.perceivable(npcId)) {
        this._removeDueMark(npcId, check.eventKey);
        pending.set(check.eventKey, setTimeout(fire, NPCManager.DELAYED_MAPPING_RETRY_MS));
        return;
      }
      // whenInView: the second ask cue ignores an open panel but still needs the colleague in view or in the room
      if (!dormant && config.whenInView && window.askCue && !window.askCue.inView(npcId)) {
        pending.set(check.eventKey, setTimeout(fire, NPCManager.DELAYED_MAPPING_RETRY_MS));
        return;
      }
      pending.delete(check.eventKey);
      this._delayedNow?.get(npcId)?.delete(check.eventKey);
      // A bark that waited out a minigame goes in the bark system's paced line (npc-barks.js afterMinigame)
      const afterMinigame = this._parkedDelayed.delete(parkedKey);
      const token = this._removeDueMark(npcId, check.eventKey) ? this._makeReactionToken(npcId) : null;
      const outer = this._afterMinigameRun;
      // only this mapping's own bark: not another NPC's set off by its setGlobal (P139 R1)
      this._afterMinigameRun = afterMinigame ? { npcId, config } : null;
      try {
        this._handleEventMapping(npcId, eventPattern, config, eventData, token);
      } finally {
        this._afterMinigameRun = outer;
        if (token && !token.claimed) token.settle('unclaimed');
      }
    };
    pending.set(check.eventKey, setTimeout(fire, config.delayMs));
    // A failed preview build's discard runs this now instead of dropping it (S3a R3 m2): its state effects are never held
    if (!this._delayedNow) this._delayedNow = new Map();
    if (!this._delayedNow.has(npcId)) this._delayedNow.set(npcId, new Map());
    this._delayedNow.get(npcId).set(check.eventKey, () => {
      clearTimeout(pending.get(check.eventKey));
      pending.delete(check.eventKey);
      this._handleEventMapping(npcId, eventPattern, config, eventData, null);
    });
    // A pending resume is lost on a reload: do not leave the NPC saved as held meanwhile (releaseSavedHold)
    if (config.needs === 'resume') window.npcNeedsSystem?.releaseSavedHold?.(npcId);
    const unseen = config.whenPerceivable && window.askCue && !window.askCue.perceivable(npcId);
    if (reactionCandidate && window.MinigameFramework?.currentMinigame && !(Number(config.delayMs) > NPCManager.REACTION_MARK_MAX_DELAY_MS) && !unseen) {
      this._addDueMark(npcId, check.eventKey);
    }
    console.log(`⏳ ${eventPattern} for ${npcId} fires in ${config.delayMs}ms (condition re-checked then)`);
  }

  /**
   * P139: run every delayed mapping parked behind the minigame that has just closed, in the order they
   * came due. Each re-checks its own gates (a minigame opened meanwhile, an ask still unseen) and parks
   * again if one holds. Their barks carry afterMinigame, so the bark system shows them one after another.
   */
  _releaseParkedDelayed() {
    const parked = [...this._parkedDelayed.entries()].sort((a, b) => a[1].seq - b[1].seq);
    this._releasingParked = true;
    try {
      for (const [key, p] of parked) {
        if (!this._parkedDelayed.has(key)) continue;
        // cancelled meanwhile (NPC re-registered, moved, knocked out): nothing to run
        if (this._delayedMappings.get(p.npcId) !== p.pending || !p.pending.has(p.eventKey)) { this._parkedDelayed.delete(key); continue; }
        clearTimeout(p.pending.get(p.eventKey));
        try { p.fire(); } catch (e) { console.warn('[NPCManager] parked delayed mapping failed', e); }
      }
    } finally {
      this._releasingParked = false;
    }
  }

  /**
   * Open a scripted conversation: an event mapping's phone call, person-chat or video
   * call, or a timedConversation. With no other scripted conversation starting or open
   * it goes as it always has. An event mapping (startDelayMs SCRIPTED_CALL_START_MS)
   * closes whatever minigame is open and opens that long after; a timedConversation
   * (startDelayMs 0) opens at once, and startMinigame closes what is open.
   *
   * A second one arriving in that window, or while the first is open, used to open
   * over it, and the first was gone for good (its onceOnly trigger persisted on the
   * close, its deferred globals already cleared). m10 R3 M-1: HaX's gallery call and
   * Victoria's, released 120-160 ms apart when the Mission Brief notes closed; F25: a
   * phone call and a person-chat, or a person-chat and a timedConversation, due
   * together. Now it waits in a queue and opens once the first, and any minigame
   * opened from it, has closed.
   * @param {{ npcId: string, label: string, sceneType: string, params: Function,
   *   startDelayMs?: number, beforeOpen?: Function, onStart?: Function, opening?: boolean,
   *   interrupt?: boolean }} conv
   *   params() builds the minigame params when it opens. dropIf() is a drop check with no side
   *   effects (true: drop it), read at every start, retries included. beforeOpen() runs just before
   *   the first start (false: drop it; a throw drops it too). onStart(minigame) runs after a real start. opening: a timedConversation,
   *   which holds the mission brief popup while queued (hasPendingOpeningConversation).
   *   interrupt: a minigame the player opens during the start delay is closed and this
   *   opens anyway, instead of waiting behind it (video-call mappings that set it).
   */
  _queueScriptedConversation(conv) {
    const framework = window.MinigameFramework;
    // The same conversation again (same NPC, scene, trigger and knot) while the first is still in its
    // start delay or waiting in the queue: a double tap on an object whose cooldown-0 mapping calls
    // (the m10 release console) queued a second copy, which reopened by itself when the first closed.
    // One already open is not matched: calling again after it may be what a cooldown-0 mapping means.
    // The repeat gives back the trigger its emit took, so a maxTriggers or cooldown mapping keeps its
    // calls (R1 M1).
    if (this._duplicateScriptedConversation(conv)) {
      this._scriptedCallTaken++;
      try { conv.undoTrigger?.(); } catch (e) { /* cosmetic */ }
      console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: the same one is already starting or waiting`);
      if (conv.sceneResume) this._sceneResumeReleased(conv.npcId, 'the same chat is already starting or waiting');
      return;
    }
    // Mid-fight a conversation does not take over the screen: it waits in the queue until the
    // fight is over (_combatHold). An auto-challenge is stale by then, so it is dropped (it
    // re-fires on the next sighting). The player's own phone never comes through here.
    // The same wait while the player is on the VM (_vmHold): a walk's npc_left / npc_arrived
    // follow-on must not replace the launcher or flag station they have open.
    // A knock-out holds it the same way, before beforeOpen runs (no latch, guard or global is spent):
    // startMinigame refuses everything then, and only Respawn, a page reload, ends a KO. A held
    // conversation with a heldKey (an event mapping's chat) is saved and rebuilt after it
    // (saveHeldConversations / resumeHeldConversations).
    if (this._combatHold(conv) || this._vmHold() || this._koHold()) {
      if (conv.dropIfBusy || conv.dropInFight) {
        this._dropForCombat(conv);
        return;
      }
      this._deferForCombat(conv);
      return;
    }
    // The tutorial prompt is on screen: wait in the queue (in order) and open once it is answered. An
    // auto-challenge is stale by then, so it is dropped as when busy. Nothing is closed for it.
    if (this._tutorialPromptHold()) {
      if (conv.dropIfBusy) {
        console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: the tutorial prompt is showing (auto-challenge)`);
        try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
        return;
      }
      console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) waits: the tutorial prompt is showing`);
      this._scriptedCallTaken++;
      this._scriptedCallQueue.push(conv);
      this._pumpScriptedCallQueue();
      return;
    }
    // A task or objective toast raised a moment ago (the room-entry task whose event
    // started this) was showing when the conversation opened, got pulled back and showed
    // again on close. Pull it back now, before it is visible, and hold toasts until the
    // conversation is up (F24).
    window.holdRecentNotifications?.();
    window.expectPanelWithin?.((conv.startDelayMs || 0) + 1000);
    if (!this._scriptedCallBusy() && this._scriptedCallQueue.length === 0) {
      this._scriptedCallTaken++;
      this._scriptedCall = this._startingScriptedCall(conv);
      // A refused or failed start goes to the head of the queue (_attemptScriptedStart)
      if (!conv.startDelayMs) {
        this._attemptScriptedStart(conv, (c) => this._openScriptedConversation(c));
        return;
      }
      if (framework.currentMinigame) {
        framework.endMinigame(false, null);
      }
      // The player's phone comes up during the wait (systems/player-poses.js); the wait is unchanged
      try {
        if (conv.sceneType === 'phone-chat' || (conv.sceneType === 'person-chat' && conv.params?.()?.videoCall === true)) {
          window.playerPoses?.phoneLead?.();
        }
      } catch (e) { /* cosmetic */ }
      setTimeout(() => {
        // Busy-guard. During the start delay the player may have opened a chat or
        // minigame of their own — e.g. an auto NPC challenge (sight/LOS) was scheduled
        // while the player was walking, then they tapped into a person-chat or a PC
        // before it opened. Opening over it here would close their minigame and steal
        // input. (Any minigame already open when this fired was closed just above, so a
        // scripted beat still interrupts what was open at emit time; this only guards a
        // minigame opened AFTER, during the delay.) An auto-challenge is DROPPED — it is
        // stale and re-fires on the next sighting; a scripted conversation is DEFERRED
        // to the queue so it is not lost.
        // A fight (or a KO) started during the start delay: wait for it to end
        if (this._combatHold(conv) || this._vmHold() || this._koHold()) {
          this._scriptedCall = null;
          if (conv.dropIfBusy || conv.dropInFight) {
            this._dropForCombat(conv);
            if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
            return;
          }
          // It held the slot, so it keeps its place at the head of the line (R1 m2)
          this._deferForCombat(conv, { front: true });
          return;
        }
        if (this._tutorialPromptHold()) {
          // The modal opened during the start delay (the prompt's wait hit its cap): wait for the answer, at the head of the line
          this._scriptedCall = null;
          if (conv.dropIfBusy) {
            console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: the tutorial prompt opened during the start delay (auto-challenge)`);
            try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
            if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
            return;
          }
          this._scriptedCallQueue.unshift(conv);
          this._pumpScriptedCallQueue();
          return;
        }
        if (this._endingModalOpen() && !window.MinigameFramework?.currentMinigame) {
          // The end-episode question opened during the start delay: wait for it to close
          this._scriptedCall = null;
          if (conv.dropIfBusy) { try { conv.onDrop?.(); } catch (e) { /* cosmetic */ } if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue(); return; }
          this._scriptedCallQueue.push(conv);
          this._pumpScriptedCallQueue();
          return;
        }
        if (window.MinigameFramework?.currentMinigame) {
          // interrupt (an opt-in video-call mapping, m02 R4 M1): the call is meant to
          // cut in before the player acts in the minigame they just opened (Ghost's
          // offer before the recovery console choice). Close that minigame and open,
          // as every scripted call did before the busy-guard. The drop check runs
          // first, so a decision made inside the delay still drops the call and the
          // minigame is left alone.
          if (conv.interrupt && !conv.dropIfBusy) {
            this._attemptScriptedStart(conv, (c) => this._interruptAndOpen(c, 'the minigame the player opened during the start delay'));
            return;
          }
          this._scriptedCall = null;
          if (conv.dropIfBusy) {
            console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: player is in a minigame (auto-challenge, re-fires on next sighting)`);
            try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
            if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
            return;
          }
          console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) deferred: player opened a minigame during the start delay`);
          this._scriptedCallQueue.push(conv);
          this._pumpScriptedCallQueue();
          return;
        }
        this._attemptScriptedStart(conv, (c) => this._openScriptedConversation(c));
      }, conv.startDelayMs);
      return;
    }
    // Already busy or a queue exists. An auto-challenge (dropIfBusy) is stale behind an
    // open/starting conversation, so drop it rather than stack it up; a scripted beat waits.
    if (conv.dropIfBusy) {
      console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: ${this._scriptedCall?.npcId || 'another'}'s conversation is starting or open (auto-challenge)`);
      try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
      return;
    }
    console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) waits: ${this._scriptedCall?.npcId || 'another'}'s conversation is starting or open`);
    this._scriptedCallTaken++;
    this._scriptedCallQueue.push(conv);
    this._pumpScriptedCallQueue();
  }

  /** The _scriptedCall record for a conversation in its start delay: what a duplicate is matched on. */
  _startingScriptedCall(conv) {
    return { npcId: conv.npcId, minigame: null, sceneType: conv.sceneType, label: conv.label, knot: conv.knot };
  }

  /**
   * True when conv repeats one still in its start delay or waiting in the queue. Only event mappings
   * carry a knot (conv.knot); a conversation without one is never matched. The label is the mapping's
   * eventPattern, so a wildcard mapping (a bare `object_interacted`) tapped on two objects is one
   * call: both copies would open the same knot with the same params.
   */
  _duplicateScriptedConversation(conv) {
    if (conv.knot === undefined || conv.knot === null) return false;
    const same = (other) => !!other && other.npcId === conv.npcId && other.sceneType === conv.sceneType &&
      other.label === conv.label && other.knot === conv.knot;
    const current = this._scriptedCall;
    if (current && !current.minigame && same(current)) return true;
    return this._scriptedCallQueue.some(same);
  }

  /**
   * The one truth test for every skipIfGlobal (timed messages, timedConversations and
   * video-call mappings): set means truthy, so a string or count global works too.
   */
  _skipGlobalSet(name) {
    return !!window.gameState?.globalVariables?.[name];
  }

  /** An event-mapping phone call (see _queueScriptedConversation). */
  _queueScriptedPhoneCall(call) {
    this._queueScriptedConversation({
      sceneType: 'phone-chat',
      label: call.eventPattern,
      startDelayMs: NPCManager.SCRIPTED_CALL_START_MS,
      ...call
    });
  }

  /**
   * True while a scripted conversation is starting, or is the open minigame. Clears a stale
   * record: `_scriptedCall` is left pointing at a closed minigame after every scripted scene.
   * The ringer's ringBlocked() and openBlocked() ask this, never `_scriptedCall` and never
   * _scriptedCallBusy() (phone calls plan 2.2).
   */
  scriptedConversationActive() {
    const current = this._scriptedCall;
    if (!current) return false;
    if (!current.minigame) return true;   // inside the start delay
    const open = window.MinigameFramework?.currentMinigame;
    if (open === current.minigame && !open._ending) return true;
    this._scriptedCall = null;
    return false;
  }

  /** The busy rule: a ringer call that is connected or opening, or a scripted conversation (plan 2.9). */
  _scriptedCallBusy() {
    return !!window.phoneRinger?.callActive?.() || this.scriptedConversationActive() || this._endingModalOpen() || this._endingInProgress();
  }

  /** The end-of-episode question (systems/ending-check.js) is up: a chat must wait, not open behind it (R3 m2). */
  _endingModalOpen() {
    return !!(typeof document !== 'undefined' && document.getElementById?.('ending-check-overlay'));
  }

  /**
   * The player has chosen "End the episode" (CA, systems/ending-check.js caEpisodeEnded): the success
   * screen and credits follow, so a queued call must not open over them. Only CA has a saved
   * "ended" state to read; SAFETYNET endings (tag, credits, aim) have none, so they are unchanged.
   * By design the hold never lifts: after End no scripted calls, mapped chats or auto-challenges open for
   * the rest of that game (the debrief and confirm question have already run).
   */
  _endingInProgress() {
    const ec = window.endingCheck;
    return !!(ec?.isCa?.() && ec.caEnded?.());
  }

  /**
   * One start of a scripted conversation, from the queue pump or straight from
   * _queueScriptedConversation (at once, or after the start delay). run(c) opens it
   * (_openScriptedConversation or _interruptAndOpen) with an onStart wrapped here.
   * A start that comes back null is a refusal: startMinigame returns null for a KO or an
   * unregistered scene, and a start that throws (ctor, init, params()) is caught by
   * _openScriptedConversation and comes back null too. onStart is held back and the conversation
   * goes back to its place (at, the head for a direct start) for the next pump tick. A KO-time
   * refusal is not counted, and the conversation is held as a fight hold is (combatHeld), so one
   * with a heldKey is saved: a KO ends only with Respawn, a page reload, and the reload rebuilds it
   * from its mapping (resumeHeldConversations). Any other refusal counts, and the third drops the
   * conversation (onDrop), so a broken one never blocks the queue behind it. A beforeOpen drop
   * never reaches onStart, so it stays dropped. The put-back keeps dropIf (a drop check that can go
   * stale while it waits, such as a video call's skipIfGlobal) and the validity recheck; the rest of
   * beforeOpen (latches, globals) has already run for this conversation and is not run again. An
   * auto-challenge (dropIfBusy) is not put back: it is stale, so it is dropped
   * (_dropForCombat: onDrop and its trigger given back). Its sighting stays spent, so a start that
   * always fails is tried once per sighting; the next sighting fires it again.
   * @param {object} c the conversation (the queued object itself: its fail count and beforeOpen live on it)
   * @param {Function} run opens a copy of c
   * @param {{ at?: number, wasHeld?: boolean }} [opts] at: the queue index it goes back to;
   *   wasHeld: its combatHeld before it left the queue
   */
  _attemptScriptedStart(c, run, { at = 0, wasHeld = false } = {}) {
    // Somebody out of an area not yet opened: the server meets them first (never for anybody else)
    if (!c._meetAsked && window.firstEntry?.needsMeet?.(c.npcId)) {
      this._meetThenStart(c, run, { at, wasHeld });
      return;
    }
    let failed = false;
    const onStart = c.onStart;
    run({ ...c, onStart: (started) => { if (started) onStart?.(started); else failed = true; } });
    if (!failed) return;
    if (c.dropIfBusy) {
      this._dropForCombat(c, 'its start was refused');
      if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
      return;
    }
    const ko = this._koHold();
    if (!ko) {
      c._startFails = (c._startFails || 0) + 1;
      if (c._startFails >= 3) {
        console.warn(`📵 ${c.sceneType} for ${c.npcId} (${c.label}) dropped: ${c._startFails} failed starts`);
        try { c.onDrop?.(); } catch (e) { /* cosmetic */ }
        if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
        return;
      }
    }
    console.log(`📵 ${c.sceneType} for ${c.npcId} (${c.label}) start refused${ko ? ' (knocked out)' : ''}: back in the queue`);
    c.combatHeld = wasHeld || ko;
    c.beforeOpen = c.recheck ? () => {
      let valid = true;
      try { valid = c.recheck() !== false; } catch (e) { valid = true; }
      if (valid) return undefined;
      try { c.onDrop?.(); } catch (e) { /* cosmetic */ }
      return false;
    } : null;
    this._scriptedCallQueue.splice(Math.min(at, this._scriptedCallQueue.length), 0, c);
    this.saveHeldConversations();
    this._pumpScriptedCallQueue();
  }

  /**
   * Wait for firstEntry.meet() before a start. The wait holds the slot as a start delay does, so
   * later conversations queue behind it. Any answer opens it ('failed' too: a story beat is never
   * lost), and it is asked once per conversation. If something came up meanwhile it goes back to
   * its place, at, and the pump opens it (an auto-challenge is stale by then, so it is dropped).
   */
  _meetThenStart(c, run, { at, wasHeld }) {
    c._meetAsked = true;
    const holding = this._startingScriptedCall(c);
    this._scriptedCall = holding;
    const go = () => {
      if (this._scriptedCall !== holding) return;   // the manager was torn down
      this._scriptedCall = null;
      const hold = this._combatHold(c) || this._vmHold() || this._koHold();
      if (!hold && !this._tutorialPromptHold() && !this._endingModalOpen() && !window.MinigameFramework?.currentMinigame) {
        this._scriptedCall = holding;
        this._attemptScriptedStart(c, run, { at, wasHeld });
        return;
      }
      if (c.dropIfBusy || (hold && c.dropInFight)) {
        this._dropForCombat(c, 'the screen was taken while the server was asked');
      } else if (hold) {
        this._deferForCombat(c, { front: true });
      } else {
        c.combatHeld = wasHeld;
        this._scriptedCallQueue.splice(Math.min(at, this._scriptedCallQueue.length), 0, c);
        this.saveHeldConversations();
      }
      if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
    };
    window.firstEntry.meet(c.npcId).then(go, go);
  }

  /**
   * The checks before a start: npcDown (the NPC is knocked out: dropped with onDrop, a throw
   * counts as not down), dropIf (true drops it), then beforeOpen (false drops it). A throw
   * from dropIf or beforeOpen is a drop too, with a console error and onDrop: beforeOpen may have half run, so it
   * is not tried again, and the line is freed for the next conversation.
   * @returns {boolean} true to go on and start it
   */
  _scriptedConversationMayOpen(conv) {
    let down = false;
    try { down = conv.npcDown?.() === true; } catch (e) { /* counts as not down */ }
    if (down) {
      console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped at open: ${conv.npcId} is knocked out`);
      try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
      return false;
    }
    try {
      if (conv.dropIf && conv.dropIf() === true) return false;
      if (conv.beforeOpen && conv.beforeOpen() === false) return false;
      return true;
    } catch (error) {
      console.error(`❌ ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: its check before opening threw`, error);
      try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
      return false;
    }
  }

  _openScriptedConversation(conv) {
    let started = null;
    if (!this._scriptedConversationMayOpen(conv)) {
      this._scriptedCall = null;
      if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
      return;
    }
    try {
      started = window.MinigameFramework.startMinigame(conv.sceneType, null, conv.params());
    } catch (error) {
      console.error(`❌ ${conv.sceneType} for ${conv.npcId} failed to open:`, error);
    }
    // conv kept for holdChatCutByDamage (a hit that cuts this chat reopens it after the fight or Respawn)
    this._scriptedCall = started ? { npcId: conv.npcId, minigame: started, conv } : null;
    if (started) this._lastScriptedChat = this._scriptedCall;   // for a panel opened over it (_scriptedChatCutBy)
    // A chat with this contact opened by its own trigger shows the thread a held reopen would: drop the reopen
    if (started && conv.sceneType === 'phone-chat' && !conv.koReopen) {
      const q = this._scriptedCallQueue;
      const before = q.length;
      for (let i = q.length - 1; i >= 0; i--) if (q[i].koReopen && q[i].npcId === conv.npcId) q.splice(i, 1);
      if (q.length !== before) this.saveHeldConversations();
    }
    conv.onStart?.(started);
    if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
  }

  /**
   * interrupt: close the open minigame and open conv in its place. The drop checks
   * (dropIf, beforeOpen) run first, so a call that would be dropped leaves the minigame alone.
   * Never used over a scripted conversation: callers check _scriptedCallBusy() first.
   */
  _interruptAndOpen(conv, what) {
    if (!this._scriptedConversationMayOpen(conv)) {
      this._scriptedCall = null;
      if (this._scriptedCallQueue.length) this._pumpScriptedCallQueue();
      return;
    }
    console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) interrupts: closing ${what}`);
    this._scriptedCall = this._startingScriptedCall(conv);
    window.MinigameFramework.endMinigame(false, null);
    this._openScriptedConversation({ ...conv, dropIf: null, beforeOpen: null });
  }

  /**
   * True while the player is in a fight (player-damage-interrupt.js playerInCombat). A
   * conversation marked combatExempt (an NPC's own knock-out scene: the fight it ended) is never
   * held by it and keeps the cut-in it had before the hold existed.
   */
  _combatHold(conv = null) {
    if (conv?.combatExempt) return false;
    try { return !!window.playerInCombat?.(); } catch (e) { return false; }
  }

  /**
   * True while the player is on the VM (window.isVmContextActive, systems/vm-context-pause.js: the
   * launcher or a flag station is open, the VM Controls overlay is up, or the tab or window is out
   * of focus). A scripted conversation waits it out, as it waits out a fight, and opens when the
   * context ends. This sits beside _combatHold, not inside it: playerInCombat() and fightIsOver()
   * are unchanged, and a voiced call still goes to the ringer on _combatHold alone.
   */
  _vmHold() {
    try { return !!window.isVmContextActive?.(); } catch (e) { return false; }
  }

  /**
   * True while the "would you like a tutorial?" modal is on screen (tutorial-manager.js
   * isPromptShowing). A scripted conversation waits it out and opens once the prompt is answered.
   * Like _vmHold, not even a combat-exempt or interrupt conversation cuts in: the modal must be
   * answered first.
   * It checks isPromptShowing (a manager without it falls back to isPromptOpen), not isPromptDue: the prompt itself waits for this queue
   * (openingScreenUp: a conversation starting, queued or open), and isPromptDue stays true through
   * the settle second and the clear-debounce, when nothing is on screen yet. Holding on it would
   * delay a new player's opening briefing by about a second over a bare canvas. Before the modal
   * shows, a conversation that opens makes the prompt wait behind it, which is the order wanted.
   */
  _tutorialPromptHold() {
    try {
      const t = window.getTutorialManager?.();
      if (!t) return false;
      return !!(t.isPromptShowing ? t.isPromptShowing() : t.isPromptOpen?.());
    } catch (e) { return false; }
  }

  /**
   * True while the player is knocked out (player-damage-interrupt.js playerIsKnockedOut).
   * startMinigame refuses every start then, and nothing ends a KO in the page: Respawn resets HP
   * and reloads (game-over-screen.js). A scripted conversation waits it out as a fight hold, so
   * one with a heldKey is saved for the reload. Also true while Respawn is under way
   * (window.breakEscapeRespawning): the HP is already reset, the page not yet reloaded.
   */
  _koHold() {
    if (window.breakEscapeRespawning === true) return true;
    try { return !!window.playerIsKnockedOut?.(); } catch (e) { return false; }
  }

  /**
   * An auto-challenge met a fight, the VM, a KO or a refused start (why): dropped and its trigger
   * given back. A fight or VM drop re-arms the sighting, so an NPC who still sees the player once
   * the fight is over, or once they leave the VM, challenges them. A KO (or Respawn under way) and a
   * refused or failed start leave the sighting spent: nothing gates the watcher on those, so it
   * would fire again every check (about 150 ms). The next sighting fires it.
   */
  _dropForCombat(conv, why = null) {
    try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
    const reason = why || (this._koHold() ? 'the player is knocked out' : 'the player is in combat');
    console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: ${reason} (auto-challenge)`);
    try { conv.undoTrigger?.(); } catch (e) { /* cosmetic */ }
    if (why || this._koHold()) return;
    try { window.sightChallengeWatcher?.rearm?.(conv.npcId); } catch (e) { /* cosmetic */ }
  }

  /**
   * "Name is calling", "Name sent a message" or "Name wants to talk to you", once per held
   * contact. kind: 'call' | 'message' | 'talk'.
   * The toast goes stale (notifications.js staleIf) once no conversation from this contact of this
   * kind is waiting out the fight any more: it has opened, or was dropped. A toast held behind a
   * panel (the held chat itself, opened by the pump) is then dropped unseen instead of replayed
   * after the chat, promising a conversation that has already happened. Only held conversations
   * that would raise this same toast count, so an unrelated chat opening and closing leaves it
   * alone. They are matched by the name shown and the kind, not the NPC id: the hold keeps one
   * toast for identical text (isQueuedDuplicate), which two held conversations from one contact,
   * or two contacts with one display name (m08's two agent_0x99 records), share. It stays until
   * none of them is held.
   */
  _toastHeld(npcId, kind) {
    const shownName = (id) => {
      const npc = this.getNPC(id);
      return (npc?.shownName && this.contactShownName(npc)) || npc?.displayName || id;
    };
    const what = kind === 'call' ? 'is calling'
      : kind === 'message' ? 'sent a message' : 'wants to talk to you';
    // Both names are read now, so a reveal while the toast waits does not unmatch them
    const staleIf = () => !this._scriptedCallQueue.some(q => q.combatHeld && q.heldToastKind === kind && shownName(q.npcId) === shownName(npcId));
    const when = this._combatHold() ? 'the fight is over' : 'you are off the VM';
    const text = () => `${shownName(npcId)} ${what}. It opens when ${when}.`;
    const opts = this.getNPC(npcId)?.shownName ? { staleIf, refresh: () => ({ message: text() }) } : { staleIf };
    try { window.showNotification?.(text(), 'info', 'Incoming', 4000, opts); } catch (e) { /* cosmetic */ }
  }

  /**
   * Hold a scripted conversation until the fight is over. It joins the queue (the pump opens it
   * once no fight, minigame or other scripted scene is up) and the player is told once, by a
   * toast, that the contact is trying to reach them. A conversation carries its story in the
   * minigame, so there is no thread row to badge before it opens. A second identical one (same
   * contact, scene and trigger) queued during the same fight is dropped. Before it opens, its
   * recheck (conv.recheck, from the event mapping) runs again: the NPC may have been knocked out
   * or hidden, or the mapping's condition may be false by now, in the long wait.
   * @param {object} conv
   * @param {{ front?: boolean, quiet?: boolean }} [opts] front: it goes to the head (it held the slot
   *   already); quiet: no toast (the caller has told the player already)
   */
  _deferForCombat(conv, opts = {}) {
    if (this._scriptedCallQueue.some(q => q !== conv && q.combatHeld && q.npcId === conv.npcId &&
        q.sceneType === conv.sceneType && q.label === conv.label)) {
      console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped: the same one is already waiting out the fight`);
      return;
    }
    const ko = this._koHold();
    console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) deferred: the player is ${ko ? 'knocked out' : this._combatHold(conv) ? 'in combat' : 'on the VM'}`);
    conv.combatHeld = true;
    if (typeof conv.recheck === 'function' && !conv.recheckWrapped) {
      const inner = conv.beforeOpen;
      conv.recheckWrapped = true;
      conv.beforeOpen = () => {
        let valid = true;
        try { valid = conv.recheck() !== false; } catch (e) { valid = true; }
        if (!valid) {
          console.log(`📵 ${conv.sceneType} for ${conv.npcId} (${conv.label}) dropped at open: no longer valid after the wait`);
          try { conv.onDrop?.(); } catch (e) { /* cosmetic */ }
          return false;
        }
        return inner ? inner() : undefined;
      };
    }
    if (opts.front) this._scriptedCallQueue.unshift(conv); else this._scriptedCallQueue.push(conv);
    let voiced = false;
    try { voiced = conv.sceneType === 'phone-chat' && conv.params?.()?.voiced === true; } catch (e) { /* cosmetic */ }
    conv.heldToastKind = voiced ? 'call' : (conv.sceneType === 'phone-chat' ? 'message' : 'talk');
    // Under the KO screen a toast ("opens when the fight is over") would be wrong and unseen; the
    // conversation arrives after Respawn without one
    if (!ko && !opts.quiet) this._toastHeld(conv.npcId, conv.heldToastKind);
    this.saveHeldConversations();
    this._pumpScriptedCallQueue();
  }

  /**
   * Conversations held by a fight (text threads and person chats; voiced calls go to the ringer,
   * which saves them as pending calls) are saved as a short list of mapping keys, so a reload
   * after a KO and Restart brings them back. Browser-local, at most HELD_SAVE_MAX records of
   * { npcId, eventPattern, handlerIndex, sceneType }, nothing in the synced player state. The
   * list is rewritten from the live queue, so a delivered or dropped conversation leaves it.
   */
  /** A KO with conversations waiting: those a reload can rebuild (a heldKey) join the saved hold. */
  _holdQueueForKnockout() {
    let changed = false;
    for (const q of this._scriptedCallQueue) {
      if (q.heldKey && !q.combatHeld) { q.combatHeld = true; changed = true; }
    }
    if (changed) this.saveHeldConversations();
  }

  /**
   * Called by player-damage-interrupt.js just before a hit closes the open minigame (the first hit
   * of a fight, a low-HP hit, any hit on a chat that cannot be closed, or a knock-out). A scripted
   * phone chat it cuts mid-thread (an event mapping's or a timed conversation's) is held and reopened
   * on the saved thread, so the player does not have to find it again by hand: after the fight, or
   * after Respawn if a knock-out follows (the hold is saved, so the reload keeps it). Only once per
   * cut chain: a reopened chat cut again stays resumable from the contact. Ringer calls have their
   * own re-ring, and person chats and cutscenes are left as they were.
   * @returns {boolean} true when a reopen was held
   */
  holdChatCutByDamage(cut) {
    const sc = this._scriptedChatCutBy(cut);
    if (!sc) return false;
    const minigame = sc.minigame;
    if (minigame._sceneType !== 'phone-chat') return false;
    const p = minigame.params || {};
    if (p.ringerCall || p.cutscene === true || sc.conv.koReopen) return false;
    // Still on this contact's thread, not the contact list or another contact
    if (minigame.currentNPCId != null && minigame.currentNPCId !== sc.npcId) return false;
    // (a chat closed under a Notepad or Casebook has reset its view; _scriptedChatCutBy matched its return)
    let view = 'conversation';
    try { if (minigame === cut && typeof minigame.ui?.getCurrentView === 'function') view = minigame.ui.getCurrentView(); } catch (e) { /* as if on the thread */ }
    if (view !== 'conversation') return false;
    const npc = this.getNPC(sc.npcId);
    if (!npc || npc.npcType !== 'phone') return false;
    const cutKnot = sc.conv.knot || sc.conv.threadKnot || null;
    // A thread already played out (ended, or back on the hub) has nothing to come back for. The story
    // runs ahead of the typeout, so lines still to appear mean it has not been read to there yet.
    if (!minigame.conversation) {
      // Under a Notepad or Casebook the chat is torn down: its saved story and thread say the same
      if (this._savedThreadDone(sc.npcId, npc, cutKnot)) return false;
    } else if (!minigame._pendingNpcMessages?.length) {
      if (minigame.conversation.storyEnded === true) return false;
      let live = [];
      try { live = (minigame.conversation.engine?.story?.currentChoices || []).map(c => c?.sourcePath); } catch (e) { /* none */ }
      if (NPCManager._restsOnHub(live, npc, cutKnot)) return false;
    }
    // The chat's own disableClose is kept: every restored story with no choices left reaches
    // _releaseForcedCall, so the reopen cannot trap the player. A pretext call ends through
    // _finishPretextCall instead, which does not release it, so it stays closable.
    const rec = { npcId: sc.npcId, reopen: true, sceneType: 'phone-chat', at: Date.now(),
      phoneId: p.phoneId || null, title: p.title || null, theme: p.theme || null,
      voiced: p.voiced === true, callLabel: p.callLabel || null,
      disableClose: p.disableClose === true && !p.pretextCallId, knot: cutKnot };
    const conv = this._koReopenConversation(sc.npcId, npc, rec);
    // Straight into the fight's hold, at the front (it was on screen already), without the
    // "sent a message" toast: the closing notice already says the chat comes back
    if (this._combatHold(conv) || this._vmHold() || this._koHold()) this._deferForCombat(conv, { front: true, quiet: true });
    else this._queueScriptedConversation(conv);
    return true;
  }

  /**
   * The scripted chat a damage close cuts: the open minigame itself, or the Notepad or Casebook the
   * player opened from it ("save to notepad": pendingPhoneReturn, or a panel's returnTo), which a hit
   * closes without going back to the chat. _scriptedCall may be gone by then, so the last scripted
   * chat is kept apart (_lastScriptedChat).
   */
  _scriptedChatCutBy(minigame) {
    const sc = this._scriptedCall;
    if (!minigame) return null;
    if (sc && sc.minigame === minigame && sc.conv) return sc;
    const last = this._lastScriptedChat;
    if (!last?.minigame || !last.conv || last.minigame === minigame) return null;
    const lp = last.minigame.params;
    const ret = window.pendingPhoneReturn;
    const overIt = (ret && lp && ret.params === lp && ret.returnToNPC === last.npcId) ||
      (lp && minigame.params?.returnTo?._parentParams === lp);
    return overIt ? last : null;
  }

  /**
   * True when every choice on offer comes from the contact's home knot (its hub) and the cut chat
   * was on another knot: the thread was played to its end and back, so there is nothing to reopen.
   * paths: the choices' source paths (knot.stitch...); an empty list is not a hub.
   */
  static _restsOnHub(paths, npc, cutKnot) {
    const knot = (x) => String(x || '').split('.')[0];
    const home = knot(npc?.homeKnot || 'start');
    return Array.isArray(paths) && paths.length > 0 && !!cutKnot && knot(cutKnot) !== home &&
      paths.every(x => knot(x) === home);
  }

  /**
   * True when the contact's saved story is played out (at its END, or back on the hub after the cut
   * chat's knot) and the thread has no unread line of theirs. An unreadable state is not done.
   */
  _savedThreadDone(npcId, npc, cutKnot) {
    if ((this.conversationHistory.get(npcId) || []).some(m => m?.type === 'npc' && !m.read)) return false;
    try {
      const st = JSON.parse(npc.storyState || 'null');
      const flow = st?.flows ? (st.flows[st.currentFlowName] || Object.values(st.flows)[0]) : st;
      if (!Array.isArray(flow?.currentChoices)) return false;
      if (flow.currentChoices.length) {
        return NPCManager._restsOnHub(flow.currentChoices.map(c => c?.originalChoicePath), npc, cutKnot);
      }
      // No choices, and the story's pointer is null (ink writes no cPath for it): at END
      const stack = flow.callstack?.threads?.at(-1)?.callstack;
      return Array.isArray(stack) && stack.length > 0 && !stack.at(-1).cPath;
    } catch (e) { return false; }
  }

  /**
   * The held reopen of a damage-cut phone chat: no knot (it opens on the saved story). It keeps the
   * cut chat's disableClose (rec.disableClose). It is dropped at open if another phone chat for the
   * same contact is already waiting (m10 Ghost re-tapped during the fight): that one opens the same
   * thread, and the two would show it twice.
   */
  _koReopenConversation(npcId, npc, rec) {
    const disableClose = rec.disableClose === true;
    const conv = {
      npcId,
      label: 'ko_reopen',
      sceneType: 'phone-chat',
      koReopen: true,
      reopenKey: { npcId, reopen: true, sceneType: 'phone-chat', at: rec.at,
        phoneId: rec.phoneId, title: rec.title, theme: rec.theme, voiced: rec.voiced === true,
        callLabel: rec.callLabel, disableClose, resumed: rec.resumed === true,
        knot: typeof rec.knot === 'string' && rec.knot.length <= 200 ? rec.knot : null },
      startDelayMs: NPCManager.SCRIPTED_CALL_START_MS,
      dropIf: () => {
        const twin = this._scriptedCallQueue.some(q => q !== conv && !q.koReopen &&
          q.npcId === npcId && q.sceneType === 'phone-chat');
        if (twin) console.log(`📵 reopen of the chat with ${npcId} dropped: another chat with them is waiting`);
        // The player opened the contact meanwhile and played the thread out
        const done = !twin && this._savedThreadDone(npcId, npc, conv.reopenKey.knot);
        if (done) console.log(`📵 reopen of the chat with ${npcId} dropped: the thread is played out`);
        return twin || done;
      },
      params: () => ({
        npcId,
        phoneId: (typeof rec.phoneId === 'string' && rec.phoneId) || npc.phoneId || 'player_phone',
        title: (typeof rec.title === 'string' && rec.title) || 'Phone',
        theme: (typeof rec.theme === 'string' && rec.theme) || npc.phoneTheme,
        voiced: rec.voiced === true,
        callLabel: typeof rec.callLabel === 'string' ? rec.callLabel : null,
        resume: true,
        disableClose
      })
    };
    return conv;
  }

  _heldStoreKey() {
    const gameId = window.breakEscapeConfig?.gameId;
    return gameId ? `be_held_conversations:${gameId}` : null;
  }

  _readHeldRecords() {
    try {
      const key = this._heldStoreKey();
      const raw = key ? window.localStorage?.getItem(key) : null;
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(r => r && typeof r.npcId === 'string' &&
        ((typeof r.eventPattern === 'string' && Number.isInteger(r.handlerIndex)) || r.reopen === true) &&
        !this._heldRecordTooOld(r)).slice(0, NPCManager.HELD_SAVE_MAX) : [];
    } catch (e) { return []; }
  }

  saveHeldConversations() {
    // Until the saved list has been read back after a load, the live queue must not overwrite it
    if (this._heldRecordsPending) return;
    try {
      const key = this._heldStoreKey();
      if (!key || !window.localStorage) return;
      const list = this._scriptedCallQueue
        .filter(q => q.combatHeld && (q.heldKey || q.reopenKey))
        .map(q => (q.heldKey ? { ...q.heldKey, sceneType: q.sceneType } : { ...q.reopenKey }))
        .concat((this._heldLeft || []).filter(r => !this._heldRecordTooOld(r)))
        .slice(0, NPCManager.HELD_SAVE_MAX);
      if (list.length) window.localStorage.setItem(key, JSON.stringify(list));
      else window.localStorage.removeItem(key);
    } catch (e) { /* storage unavailable: the hold stays in memory only */ }
  }

  /**
   * On game_loaded: queue again the conversations a reload dropped from a fight's hold. Each is
   * rebuilt from its mapping without the mapping's side effects (they ran before the reload).
   * A record whose NPC is not registered yet stays saved and is tried when that NPC registers.
   */
  resumeHeldConversations() {
    const records = this._readHeldRecords();
    this._heldRecordsPending = false;
    this._heldLeft = [];
    for (const rec of records) {
      if (!this._resumeHeldRecord(rec)) this._heldLeft.push(rec);
    }
    this.saveHeldConversations();
  }

  // `once` is whether the record's mapping is onceOnly: as saved by this build, or from the mapping
  // when it is known (an older record has neither, and counts as repeatable)
  _heldRecordTooOld(rec, once = rec.once === true) {
    return !once && Number.isFinite(rec.at) && Date.now() - rec.at > NPCManager.HELD_SAVE_MAX_AGE_MS;
  }

  /** True when the record was handled (queued, or dropped as no longer rebuildable). */
  _resumeHeldRecord(rec) {
    const npc = this.npcs.get(rec.npcId);
    if (!npc) return this._heldRecordTooOld(rec);   // true: too old, handled (dropped); not registered yet (its room has not loaded): kept, tried when it registers
    if (rec.reopen === true) {
      // A phone chat a hit cut (holdChatCutByDamage): its thread and story position are in
      // the synced phone state, so it opens on them, with no knot. Nothing of its trigger runs again.
      if (npc.npcType !== 'phone' || !npc.storyState) return true;
      // Brought back by a reload once already (a knock-out in its start delay saved it again): drop it,
      // or each KO there would reload it for ever. The thread stays resumable from the contact by hand.
      if (rec.resumed === true) {
        console.log(`📵 reopen of the chat with ${rec.npcId} dropped: a reload brought it back once already`);
        return true;
      }
      console.log(`📵 reopening the phone chat with ${rec.npcId} that a hit cut`);
      this._queueScriptedConversation(this._koReopenConversation(rec.npcId, npc, { ...rec, resumed: true }));
      return true;
    }
    const mapping = this._normalizeEventMappings(npc.eventMappings)[rec.handlerIndex];
    if (!mapping || mapping.eventPattern !== rec.eventPattern) return true;
    const config = this._buildMappingConfig(mapping, rec.handlerIndex);
    if (this._heldRecordTooOld(rec, !!config.once)) {
      console.log(`📵 saved hold for ${rec.npcId} (${rec.eventPattern}) dropped: too old`);
      return true;
    }
    // R3 m3: the mapping's condition is read again now, less the terms on its own setGlobal keys (it
    // wrote those before the reload). A story hold whose condition still holds survives a long break.
    const rw = this._heldCallRingWhile(config);
    if (rw && !this.ringConditionHolds(rw)) {
      console.log(`📵 saved hold for ${rec.npcId} (${rec.eventPattern}) dropped on resume: its condition no longer holds`);
      return true;
    }
    const eventKey = `${rec.npcId}:${rec.eventPattern}:${rec.handlerIndex}`;
    const triggered = this.triggeredEvents.get(eventKey) || { count: 0, lastTime: 0 };
    triggered.count++;
    triggered.lastTime = Date.now();
    this.triggeredEvents.set(eventKey, triggered);
    const persistOnClose = (config.once || config.maxTriggers)
      ? () => this._persistTriggerOnClose(rec.npcId, eventKey) : () => {};
    const ownKOEvent = rec.eventPattern.startsWith('npc_ko');
    console.log(`📵 resuming ${rec.sceneType} for ${rec.npcId} (${rec.eventPattern}) held by a fight before the reload`);
    this._openMappingConversation(rec.npcId, npc, rec.eventPattern, config, { _resumeHeld: true },
      { ownKOEvent, wasHostile: false, ownWrites: {}, isRing: false, ringSetGlobalRestore: null, persistOnClose, eventKey, resumed: true, heldAt: rec.at });
    return true;
  }

  // ---- Forced scene resume: a closing debrief cut off by a reload ----------------------------
  // A person-chat mapping with disableClose and endingCheck (the closing debrief) saves a record when its chat
  // opens; a real end clears it. A record loaded from the server reopens the chat at its last choice rest on
  // game_loaded, and once-only room-entry backstops wait for it (_mappingWouldFire). An NPC with a repeatable
  // mapping that opens a chat (m08, m09, m10 reopen their own debriefs) gets no record.

  /** Does this mapping open a closing scene the reload resume covers? */
  _sceneResumeQualifies(npc, config) {
    if (!npc || npc.npcType !== 'person' || !config) return false;
    if (config.conversationMode !== 'person-chat' || config.disableClose !== true || config.endingCheck !== true) return false;
    return !this._normalizeEventMappings(npc.eventMappings).some(m => m && typeof m.conversationMode === 'string' &&
      !(m.onceOnly || m.once) && m.maxTriggers !== 1);
  }

  /** The saved record, if it is well formed. */
  static readSceneRecord(globals) {
    const r = globals?.[NPCManager.SCENE_RESUME_GLOBAL];
    if (!r || typeof r !== 'object' || typeof r.npcId !== 'string' || typeof r.eventPattern !== 'string' ||
        !Number.isInteger(r.handlerIndex)) return null;
    return r;
  }

  /** The record loaded with this page (read once, before this session writes its own). */
  _sceneResumeLoaded() {
    if (this._sceneResume === undefined) {
      const rec = NPCManager.readSceneRecord(window.gameState?.globalVariables);
      this._sceneResume = rec ? { rec, state: 'pending' } : null;
    }
    return this._sceneResume;
  }

  /** True while a loaded record waits to resume or its resumed chat is open (the backstop hold). */
  _sceneResumeHolds() {
    return !!this._sceneResumeLoaded();
  }

  _writeSceneRecord(rec) {
    const g = window.gameState?.globalVariables;
    if (!g) return;
    if (rec) g[NPCManager.SCENE_RESUME_GLOBAL] = rec;
    else if (!(NPCManager.SCENE_RESUME_GLOBAL in g)) return;
    else delete g[NPCManager.SCENE_RESUME_GLOBAL];
    try { window.stateSync?.requestSoon?.(); } catch (e) { /* the pagehide flush still carries it */ }
  }

  /** Clear the record and end the hold. */
  _clearSceneRecord(why) {
    if (why) console.log(`🎬 closing scene record cleared: ${why}`);
    const held = this._sceneResumeLoaded();
    this._sceneResume = null;
    this._writeSceneRecord(null);
    if (!held) return;
    this._rerunSceneHeldRows(held.rec.npcId);
    this._askMissedConclusionSoon();
  }

  /** The page before the reload may have concluded the mission after this one was served (objectives-manager). */
  _askMissedConclusionSoon() {
    setTimeout(() => {
      window.objectivesManager?.recheckMissedConclusion?.()
        ?.catch?.(e => console.warn('[NPCManager] missed-conclusion check failed:', e));
    }, NPCManager.SCENE_RESUME_WATCH_MS);
  }

  /** The resumed chat closed without a real end, or never opened: the hold ends; the record stays for a later reload. */
  _sceneResumeReleased(npcId, why) {
    if (this._sceneResume && this._sceneResume.rec.npcId === npcId) {
      console.log(`🎬 closing scene resume for ${npcId} released: ${why}`);
      this._sceneResume = null;
      this._rerunSceneHeldRows(npcId);
      this._askMissedConclusionSoon();
    }
  }

  /**
   * The hold has ended: each row it refused (the boot room entry comes before game_loaded) runs again, once,
   * through the normal trigger path (its condition, onceOnly and the rest judged now), if the player is still
   * in its room. Only those rows: room_entered is not emitted again, so no other row fires twice. It waits
   * while a chat with the scene's NPC is on screen, so a completion it makes comes after the chat's own
   * (objectives-manager then finds the task completed or completing and does nothing).
   */
  _rerunSceneHeldRows(npcId) {
    if (!this._sceneHeldRows.size) return;
    const rows = [...this._sceneHeldRows.values()];
    this._sceneHeldRows.clear();
    const run = () => {
      const open = window.MinigameFramework?.currentMinigame;
      if (open && !open._ending && (open.npcId ?? open.params?.npcId) === npcId) { setTimeout(run, NPCManager.SCENE_RESUME_POLL_MS); return; }
      for (const row of rows) {
        if (!NPCManager.playerStillInRoom(row.roomId)) {
          console.log(`🎬 ${row.npcId} ${row.eventPattern}: held by the closing scene, not run again (the player has left ${row.roomId})`);
          continue;
        }
        console.log(`🎬 ${row.npcId} ${row.eventPattern}: held by the closing scene, run again now the hold is over`);
        const { _roomEnteredSeq, ...eventData } = row.eventData || {};
        try { this._dispatchMapping(row.npcId, row.eventPattern, row.config, eventData); }
        catch (e) { console.error(`❌ re-run of ${row.npcId} ${row.eventPattern} failed`, e); }
      }
    };
    setTimeout(run, 0);
  }

  /**
   * Did the NPC's chat really end (story over, or an exit tag)? In the session this reads the cleanup save made
   * before conversation_closed. After a load only the settled exit flag x is kept (importNpcStoryStates sets
   * hasEnded false, and a variables-only seed's hasEnded true says nothing), and only a snapshot settled since
   * the record was written (since) counts: an older one is an earlier chat with the same NPC.
   */
  _sceneEndedFor(npcId, since = null) {
    const st = window.npcConversationStateManager?.getNPCState?.(npcId);
    if (!st) return false;
    if (st.hasEnded === true && st.seededFromSave !== true) return true;
    const settled = st.settled;
    if (settled?.x !== true) return false;
    return !Number.isFinite(since) || (Number.isFinite(settled.at) && settled.at >= since);
  }

  /** person-chat onStart: write the record for a qualifying opener, mark a resumed one open, and clear on a real end. */
  _sceneRecordOnStart(npcId, npc, eventPattern, config, ctx, minigame = null) {
    const resumed = ctx?.sceneResume === true;
    if (!resumed && !this._sceneResumeQualifies(npc, config)) return;
    this._sceneResumeLoaded();   // read the loaded record before this session's own write can be mistaken for it
    let since;
    if (resumed) {
      if (this._sceneResume) this._sceneResume.state = 'open';
      since = NPCManager.readSceneRecord(window.gameState?.globalVariables)?.at;
    } else {
      since = Date.now();
      this._writeSceneRecord({ npcId, eventPattern, handlerIndex: config.handlerIndex, at: since });
    }
    if (!this.eventDispatcher) return;
    const eventName = `conversation_closed:${npcId}`;
    let closed = false;
    const onClosed = () => {
      closed = true;
      this.eventDispatcher.off(eventName, onClosed);
      if (this._sceneEndedFor(npcId, since)) this._clearSceneRecord(`${npcId}'s closing scene ended`);
      else if (resumed) this._sceneResumeReleased(npcId, 'closed before its end');
    };
    this.eventDispatcher.on(eventName, onClosed);
    // m3: a resumed chat torn down with no conversation_closed (person-chat emits it only once start() ran)
    // would keep the hold all session. Watch it while the hold lasts: gone from the screen, not handed over
    // to a child, and no chat with this NPC up instead, it releases the hold.
    if (resumed && minigame && this._sceneResume) {
      const held = this._sceneResume;
      const watch = () => {
        if (closed || this._sceneResume !== held) return;
        const current = window.MinigameFramework?.currentMinigame;
        const stillUp = current === minigame || minigame._suspendedForChild === true ||
          (current && (current.npcId ?? current.params?.npcId) === npcId);
        if (stillUp) { setTimeout(watch, NPCManager.SCENE_RESUME_WATCH_MS); return; }
        this.eventDispatcher.off(eventName, onClosed);
        this._sceneResumeReleased(npcId, 'its chat went away without a close');
      };
      setTimeout(watch, NPCManager.SCENE_RESUME_WATCH_MS);
    }
  }

  /**
   * On game_loaded: reopen a closing scene the reload cut off, at its last choice rest (no knot). Nothing of
   * its opener runs again. Dropped, with the record, when it can no longer be rebuilt: the backstops then run as before.
   */
  resumeForcedScene() {
    const held = this._sceneResumeLoaded();
    if (!held || held.state !== 'pending') return;
    const rec = held.rec;
    const drop = (why) => this._clearSceneRecord(`resume of ${rec.npcId} dropped: ${why}`);
    // Read at game_loaded and again when it would open (m2): the wait behind the brief can be long
    const stale = () => {
      const g = window.gameState?.globalVariables || {};
      if (window.breakEscapeConfig?.missionConcludedAt || g.__ending_committed === 'concluded') return 'the mission is concluded';
      if (g.__ending_held) return 'an ending is held';
      // The scene really ended (an exit tag; a story that ran to END with no exit tag is not seen after a
      // load: _sceneEndedFor). The backstop then runs as before.
      if (this._sceneEndedFor(rec.npcId, rec.at)) return 'its scene had already ended';
      return null;
    };
    const staleNow = stale();
    if (staleNow) return drop(staleNow);
    const npc = this.npcs.get(rec.npcId);
    if (!npc) return drop('its NPC is not registered at load');
    try { if (window.npcHostileSystem?.isNPCKO?.(rec.npcId)) return drop('its NPC is knocked out'); } catch (e) { /* not KO */ }
    const mapping = this._normalizeEventMappings(npc.eventMappings)[rec.handlerIndex];
    if (!mapping || mapping.eventPattern !== rec.eventPattern) return drop('its mapping has changed');
    const config = this._buildMappingConfig(mapping, rec.handlerIndex);
    if (!this._sceneResumeQualifies(npc, config)) return drop('its mapping no longer qualifies');

    const POLL_MS = NPCManager.SCENE_RESUME_POLL_MS;
    let pendingWaited = 0;   // ms waited on a pending brief with nothing on screen (counted in polls)
    const openWhenClear = () => {
      if (this._sceneResume !== held) return;   // cleared or released while waiting
      const staleAtOpen = stale();
      if (staleAtOpen) return drop(staleAtOpen);
      // A chat with this NPC already on screen (opened another way while the resume waited): no second one.
      // The record stays; if that chat ends the scene, the next load drops it (an exit settled since the record).
      const current = window.MinigameFramework?.currentMinigame;
      if (current && !current._ending && (current.npcId ?? current.params?.npcId) === rec.npcId) {
        return this._sceneResumeReleased(rec.npcId, 'a chat with it is already open');
      }
      // The open Mission Brief (a minigame once shown), any other minigame and the session overlay go first,
      // however long they stay: queued over one, the scene would close it (m1). The time limit is only for
      // a brief that is still pending with nothing on screen (a stuck flag).
      const onScreen = !!window.MinigameFramework?.currentMinigame || window.breakEscapeSessionOverlayShowing === true;
      if (onScreen) { pendingWaited = 0; setTimeout(open, POLL_MS); return; }
      if (window.missionBriefPending === true && pendingWaited < NPCManager.SCENE_RESUME_WAIT_MS) {
        pendingWaited += POLL_MS;
        setTimeout(open, POLL_MS);
        return;
      }
      held.state = 'queued';
      const eventKey = `${rec.npcId}:${rec.eventPattern}:${rec.handlerIndex}`;
      const triggered = this.triggeredEvents.get(eventKey) || { count: 0, lastTime: 0 };
      triggered.count++;
      triggered.lastTime = Date.now();
      this.triggeredEvents.set(eventKey, triggered);
      const persistOnClose = (config.once || config.maxTriggers)
        ? () => this._persistTriggerOnClose(rec.npcId, eventKey) : () => {};
      console.log(`🎬 resuming ${rec.npcId}'s closing scene (${rec.eventPattern}) at its last choice`);
      this._openMappingConversation(rec.npcId, npc, rec.eventPattern, { ...config, resumeAtRest: true }, { _sceneResume: true },
        { ownKOEvent: false, wasHostile: false, ownWrites: {}, isRing: false, ringSetGlobalRestore: null, persistOnClose, eventKey,
          resumed: true, sceneResume: true });
    };
    // Usually run from a timer (behind the brief), where resumePendingCalls' catch can't see a throw
    const open = () => {
      try { openWhenClear(); } catch (e) {
        console.error('❌ reopening the closing scene failed', e);
        if (this._sceneResume === held) this._sceneResumeReleased(rec.npcId, 'its reopening threw');
      }
    };
    open();
  }

  /**
   * The `ringWhile` for a voiced call held by a fight: the mapping's condition (a string of
   * `globalVars.*` terms joined by &&), less any term that reads a key the mapping itself wrote.
   * The queue path (_heldMappingStillValid) does the same job another way, by putting the mapping's
   * own writes back to their previous values while it reads the condition. Neither follows a cascade
   * (the mapping sets X, another mapping sets Y from X, the condition reads Y).
   */
  _heldCallRingWhile(config) {
    if (typeof config.condition !== 'string' || !config.condition.trim() || config.condition.includes('||')) return null;
    const own = Object.keys(config.setGlobal || {});
    // Terms that read a key the mapping itself wrote are left out: its latch is not a reason to drop it
    const terms = config.condition.split('&&').map(t => t.trim()).filter(Boolean)
      .filter(t => !own.some(k => new RegExp(`globalVars\\.${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w$])`).test(t)));
    return terms.length ? terms.join(' && ') : null;
  }

  /**
   * The re-check a combat-held mapping conversation runs when it finally opens. False when the
   * NPC is gone, hidden by a mapping, knocked out (except for its own knock-out event), or
   * newly hostile, or when the mapping's condition no longer holds. The condition is read with
   * the mapping's own setGlobal writes put back for the moment (it has already written its
   * latch, and a condition such as `!globalVars.x` or `x === true` would read its own writes).
   */
  _heldMappingStillValid(npcId, eventPattern, config, eventData, ctx = {}) {
    const npc = this.getNPC(npcId);
    if (!npc || this.npcs?.has?.(npcId) === false) return false;
    // Hidden after it was queued drops it. Hidden already at queue time does not: an npc_left chat
    // for an NPC who has just walked out is meant to open with him hidden, and the unheld path
    // opens it without a hidden check at all.
    if (this.isHiddenByMapping?.(npcId) && !ctx.wasHidden) return false;
    const hs = window.npcHostileSystem;
    if (npc.npcType === 'person' && !ctx.ownKO) {
      if (hs?.isNPCKO?.(npcId)) return false;
      if (hs?.isNPCHostile?.(npcId) && !ctx.wasHostile) return false;
    }
    if (config.condition && !ctx.skipCondition) {
      const globals = window.gameState?.globalVariables;
      const own = ctx.ownWrites || {};
      const saved = [];
      try {
        if (globals) {
          for (const [k, w] of Object.entries(own)) {
            if (globals[k] === w.wrote) { saved.push([k, globals[k]]); globals[k] = w.prev; }
          }
        }
        const ok = typeof config.condition === 'function'
          ? !!config.condition(eventData, npc)
          : !!safeEvaluateCondition(config.condition, eventData);
        if (!ok) return false;
      } catch (e) {
        return true;
      } finally {
        if (globals) for (const [k, v] of saved) globals[k] = v;
      }
    }
    return true;
  }

  /**
   * The room a room_entered mapping is about: `room_entered:<room>`, or the event's roomId on a bare
   * `room_entered`. Null for any other event.
   */
  static roomEnteredRoom(eventPattern, eventData) {
    if (typeof eventPattern !== 'string') return null;
    if (eventPattern.startsWith('room_entered:')) return eventPattern.slice('room_entered:'.length) || null;
    if (eventPattern === 'room_entered' && typeof eventData?.roomId === 'string') return eventData.roomId || null;
    return null;
  }

  /**
   * Is the player still in this room, as the engine tracks it (rooms.js currentPlayerRoom)? In a
   * doorway or wall gap currentPlayerRoom is null and the last room stood in counts. Unknown (no
   * room tracked yet) counts as still in.
   */
  static playerStillInRoom(roomId) {
    const cur = window.currentPlayerRoom;
    if (cur) return cur === roomId;
    return !window.lastPlayerRoom || window.lastPlayerRoom === roomId;
  }

  /**
   * Is the player too busy for a waitUntilIdle person-chat? Any minigame or chat (an idle phone too),
   * the BondVisualiser, a confirm, a fight, a knock-out (player-idle.js playerBusy), a modal or the VM,
   * the Resume overlay, the Mission Brief on its way, a call ringing or connected, a scripted
   * conversation starting, open or queued, the tutorial prompt or the end-of-episode question.
   */
  _idleChatBusy() {
    const fw = window.MinigameFramework;
    const busy = playerBusyFn
      ? playerBusyFn({ minigame: fw?.currentMinigame || null, confirms: true, fights: true, combat: true, ignoreDelayed: true })
      : (!!fw?.currentMinigame || this._koHold());
    return busy
      || playerIsBusy() || loadOverlayUp() || missionBriefUpcoming()
      || !!window.phoneRinger?.ringHoldsTexts?.() || this._scriptedCallBusy() || this._scriptedCallQueue.length > 0
      || this._tutorialPromptHold() || this._endingModalOpen();
  }

  /** waitUntilIdle at open: true (drop, logged) when the mapping no longer holds. The trigger stays spent. */
  _idleChatStale(npcId, eventPattern, heldCtx) {
    let valid = true;
    try { valid = heldCtx.recheck() !== false; } catch (e) { valid = true; }
    if (!valid) console.log(`📵 person-chat for ${npcId} (${eventPattern}) dropped: waitUntilIdle and the mapping no longer holds`);
    return !valid;
  }

  /**
   * waitUntilIdle on a person-chat mapping: a one-off scene (a narrator line) that waits for the player.
   * The NPC's own next talk is left as it was (the knot goes in as the chat's startKnot only). While the
   * player is busy (_idleChatBusy) it waits, looking again every SCRIPTED_CALL_RETRY_MS; once they are
   * idle the mapping is re-checked (drop if it no longer holds), then it goes down the normal path. Past
   * maxWaitMs (DEFAULT_IDLE_CHAT_MAX_MS) of waiting it is dropped. A drop is silent and keeps the trigger
   * spent, so an onceOnly line never comes back. The wait is not saved: a reload while waiting loses it.
   * @returns {boolean} true: held or dropped (the caller stops); false: open it now
   */
  _idleChatHold(npcId, npc, eventPattern, config, eventData, ctx, heldCtx) {
    const km = ctx.knotMove;
    // First pass only: later rechecks must not undo a knot set by something else during the wait
    if (ctx._idleFrom === undefined && km && npc.currentKnot === km.set) npc.currentKnot = km.from;
    const from = ctx._idleFrom ?? Date.now();
    const capMs = NPCManager.normaliseMaxWaitMs(config.maxWaitMs) || NPCManager.DEFAULT_IDLE_CHAT_MAX_MS;
    if (!this._idleChatBusy()) return this._idleChatStale(npcId, eventPattern, heldCtx);
    if (Date.now() - from >= capMs) {
      console.log(`📵 person-chat for ${npcId} (${eventPattern}) dropped: the player was busy for ${capMs}ms (waitUntilIdle)`);
      return true;
    }
    if (ctx._idleFrom === undefined) console.log(`⏳ person-chat for ${npcId} (${eventPattern}) waits for an idle player (waitUntilIdle)`);
    setTimeout(() => {
      // Gone, hidden or knocked out meanwhile, or the condition stopped holding: drop now
      if (this._idleChatStale(npcId, eventPattern, heldCtx)) return;
      this._openMappingConversation(npcId, npc, eventPattern, config, eventData, { ...ctx, _idleFrom: from });
    }, NPCManager.SCRIPTED_CALL_RETRY_MS);
    return true;
  }

  /**
   * recheckAtOpen, a mapping's person-chat read again at the moment it would open (after the 500 ms
   * start delay, after a wait in the queue, and at every retry). It is dropped when a room_entered
   * mapping's player has left that room, or when the mapping's re-check fails (_heldMappingStillValid:
   * the condition, less its own writes, and the NPC gone, hidden, knocked out or newly hostile). A
   * drop puts the knot back (onDrop) and gives back the trigger (undoTrigger), so no cooldown or
   * count stops the next real event: it fires as if this one had never happened. The room is read
   * from the engine, not from a scenario tracker global: the order in which two NPCs' rows run on one
   * room_entered event is their registration order, which a room unload and reload changes.
   * @returns {boolean} true: dropped
   */
  _recheckAtOpenDrops(npcId, eventPattern, eventData, heldCtx, onDrop) {
    let why = null;
    const room = NPCManager.roomEnteredRoom(eventPattern, eventData);
    if (room && !NPCManager.playerStillInRoom(room)) {
      why = `the player has left ${room}`;
    } else {
      let valid = true;
      try { valid = heldCtx.recheck() !== false; } catch (e) { valid = true; }
      if (!valid) why = 'the mapping no longer holds';
    }
    if (!why) return false;
    console.log(`📵 person-chat for ${npcId} (${eventPattern}) dropped at open: ${why}`);
    try { onDrop?.(); } catch (e) { /* cosmetic */ }
    try { heldCtx.undoTrigger?.(); } catch (e) { /* cosmetic */ }
    return true;
  }

  // A queued conversation opens when none is starting or open, no minigame is open
  // (the player may have gone from the call to the notepad and back) and the player is
  // not knocked out (startMinigame would refuse it, and it would be lost). One marked
  // interrupt does not wait for a minigame that is not a scripted conversation: it
  // closes it and opens (it still waits behind another scripted conversation).
  _pumpScriptedCallQueue() {
    if (this._scriptedCallTimer) return;
    const tick = () => {
      this._scriptedCallTimer = null;
      if (!this._scriptedCallQueue.length) return;
      const framework = window.MinigameFramework;
      // A fight holds the line, but a conversation exempt from it (an NPC's own knock-out scene)
      // goes ahead of the held ones; the held ones keep their order
      let at = 0;
      // Knocked out: nothing opens (startMinigame would refuse it), not even a combat-exempt scene,
      // and only Respawn's page reload ends it. Everything waiting that a reload can rebuild (a
      // heldKey) joins the saved hold now, or the reload would lose it.
      if (this._koHold()) {
        this._holdQueueForKnockout();
        this._scriptedCallTimer = setTimeout(tick, NPCManager.SCRIPTED_CALL_RETRY_MS);
        return;
      }
      if (this._vmHold()) {   // on the VM nothing opens, not even a combat-exempt scene
        this._scriptedCallTimer = setTimeout(tick, NPCManager.SCRIPTED_CALL_RETRY_MS);
        return;
      }
      if (this._tutorialPromptHold()) {   // nor over the tutorial prompt, the modal the player must answer first
        this._scriptedCallTimer = setTimeout(tick, NPCManager.SCRIPTED_CALL_RETRY_MS);
        return;
      }
      if (this._combatHold()) {
        at = this._scriptedCallQueue.findIndex(q => q.combatExempt);
        if (at < 0) {
          this._scriptedCallTimer = setTimeout(tick, NPCManager.SCRIPTED_CALL_RETRY_MS);
          return;
        }
      }
      // A start that comes back null (or throws) goes back to its place: _attemptScriptedStart
      const open = (c, run) => {
        const wasHeld = c.combatHeld;
        this._scriptedCallQueue.splice(at, 1);
        c.combatHeld = false;   // left the hold: a copy re-queued later is not saved or deduped as fight-held
        this.saveHeldConversations();
        this._attemptScriptedStart(c, run, { at, wasHeld });
      };
      const head = this._scriptedCallQueue[at];
      if (framework && !this._scriptedCallBusy() && framework.currentMinigame &&
          head.interrupt && !head.dropIfBusy) {
        open(head, (c) => this._interruptAndOpen(c, 'the open minigame (queued call)'));
        return;
      }
      if (!framework || this._scriptedCallBusy() || framework.currentMinigame) {
        this._scriptedCallTimer = setTimeout(tick, NPCManager.SCRIPTED_CALL_RETRY_MS);
        return;
      }
      const conv = this._scriptedCallQueue[at];
      open(conv, (c) => {
        this._scriptedCall = this._startingScriptedCall(c);
        this._openScriptedConversation(c);
      });
    };
    this._scriptedCallTimer = setTimeout(tick, NPCManager.SCRIPTED_CALL_RETRY_MS);
  }

  /** Cancel an NPC's pending delayMs mappings and barkDelay barks. */
  _cancelDelayedMappings(npcId, { destroying = false } = {}) {
    this._delayedNow?.delete(npcId);
    for (const [key, p] of this._parkedDelayed) if (p.npcId === npcId) this._parkedDelayed.delete(key);
    this._clearReactions(npcId, 'cancelled');
    if (destroying) this._globalHeld = this._globalHeld.filter(h => h.npcId !== npcId);
    const lives = this._delayedBarkLives.get(npcId);
    this._delayedBarkLives.delete(npcId);
    const pending = this._delayedMappings.get(npcId);
    if (!pending) return;
    for (const timer of pending.values()) clearTimeout(timer);
    this._delayedMappings.delete(npcId);
    // A barkDelay timer cancelled by a room discard or an NPC re-register never spoke, and its
    // listeners are gone until the NPC registers again: give the once-only flag back so the line
    // is not lost. destroy() ends the manager, so it releases nothing.
    if (lives) for (const [key, life] of lives) if (pending.has(key)) {
      this._clearEarshotWait(life);
      if (life?.eventKey) this._earshotLiveByKey.delete(life.eventKey);
      if (!destroying) { try { life.onDropped?.(); } catch (e) { console.warn('[NPCManager] bark release failed', e); } }
    }
  }

  /** Remove the event-mapping listeners registered for an NPC (see registerNPC). */
  _removeEventMappingListeners(npcId) {
    this._cancelDelayedMappings(npcId);
    const listeners = this.eventListeners.get(npcId);
    if (!listeners) return;
    if (this.eventDispatcher) {
      for (const { pattern, listener } of listeners) {
        this.eventDispatcher.off(pattern, listener);
      }
    }
    this.eventListeners.delete(npcId);
  }

  /**
   * One NPC's eventMappings as an array, whether the scenario wrote them as an array (the
   * common form) or as a { pattern: config } object. The array index is the handlerIndex used
   * for dedup and for restoring a held ending.
   */
  _normalizeEventMappings(eventMappings) {
    if (!eventMappings) return [];
    return Array.isArray(eventMappings)
      ? eventMappings
      : Object.entries(eventMappings).map(([pattern, config]) => ({
          eventPattern: pattern,
          ...(typeof config === 'string' ? { targetKnot: config } : config)
        }));
  }

  /** An NPC's definition from the loaded scenario, for a mapping whose NPC is not registered yet. */
  _scenarioNpcDef(npcId) {
    const rooms = (typeof window !== 'undefined' && window.gameScenario?.rooms) || null;
    if (!rooms) return null;
    for (const room of Object.values(rooms)) {
      const found = (room?.npcs || []).find(n => (n?.id ?? n) === npcId);
      if (found) return found;
    }
    return null;
  }

  /**
   * Rebuild the action that runs a held endingCheck mapping, for a hold restored after a reload
   * (systems/ending-check.js). The descriptor names the NPC, the event pattern and the mapping's
   * index; this rebuilds its config and returns the same confirmed re-run the live "End the
   * mission" path uses. Returns null if the mapping can't be found.
   */
  _rebuildHeldMapping(record) {
    if (!record || record.npcId == null) return null;
    const { npcId, eventPattern, handlerIndex } = record;
    const entry = this.npcs.get(npcId) || this._scenarioNpcDef(npcId);
    const mappings = this._normalizeEventMappings(entry?.eventMappings);
    const idx = Number.isInteger(handlerIndex)
      ? handlerIndex
      : mappings.findIndex(m => m.eventPattern === eventPattern);
    const mapping = mappings[idx];
    if (!mapping) return null;
    const config = this._buildMappingConfig(mapping, idx);
    return () => this._handleEventMapping(npcId, eventPattern, config, { _endingConfirmed: true });
  }

  /**
   * Would any NPC's eventMapping run for this event now? Ask before emitting it: firing spends a
   * once-only or cooldown mapping. No side effects.
   */
  wouldReact(eventName, eventData) {
    for (const [npcId, list] of this.eventListeners) {
      for (const { pattern, config } of list) {
        const match = pattern === eventName || (pattern.endsWith('*') && eventName.startsWith(pattern.slice(0, -1)));
        if (match && config && this._mappingWouldFire(npcId, pattern, config, eventData).fire) return true;
      }
    }
    return false;
  }

  /**
   * The handler config for one eventMappings entry. Shared by the listeners and
   * by the lockpick interrupt gate, so both judge a mapping the same way.
   */
  _buildMappingConfig(mapping, mappingIndex) {
    return {
        handlerIndex: mappingIndex, // per-handler dedup discriminator (see _handleEventMapping)
        knot: mapping.targetKnot || mapping.knot,
        bark: mapping.bark,
        once: mapping.onceOnly || mapping.once,
        cooldown: mapping.cooldown,
        condition: mapping.condition,
        delayMs: Number(mapping.delayMs) > 0 ? Number(mapping.delayMs) : 0,  // fire this long after the event, re-checking then
        fireDuringMinigame: mapping.fireDuringMinigame === true,   // with delayMs: fire at the delay even with a minigame open (only for a mapping that opens nothing)
        whenPerceivable: mapping.whenPerceivable === true,   // with delayMs: also wait until the player could notice it (ask-cue.js)
        whenInView: mapping.whenInView === true,             // with delayMs: wait until the NPC is on camera or in the player's room, ignoring an open minigame (ask-cue.js inView)
        askCue: mapping.askCue === true,                     // show the colleague-is-asking cue (marker and toast) when it fires
        askCueMs: Number(mapping.askCueMs) > 0 ? Number(mapping.askCueMs) : 0,   // how long the marker stays: the reply window (0: the default)
        askCueQuiet: mapping.askCueQuiet === true,           // marker only, no toast (a reload restoring an ask already announced)
        askCueUntil: typeof mapping.askCueUntil === 'string' ? mapping.askCueUntil : null,  // the marker goes when this global leaves ''
        askCueAwayGlobal: typeof mapping.askCueAwayGlobal === 'string' ? mapping.askCueAwayGlobal : null,  // set true (marker cleared) once the player has walked away from the NPC
        askCueAwayMs: Number(mapping.askCueAwayMs) > 0 ? Number(mapping.askCueAwayMs) : 0,  // how long away counts as walked away (0: the default)
        askCueAwayPx: Number(mapping.askCueAwayPx) > 0 ? Number(mapping.askCueAwayPx) : 0,  // how far (px) counts as walked away (0: the default 256)
        barkDelay: Number(mapping.barkDelay) > 0 ? Number(mapping.barkDelay) : 0,  // ms: the bark alone waits this long (_delayBark)
        overMinigame: mapping.overMinigame === true,   // a bark shown over an open minigame instead of held (npc-barks.js)
        applyOnShow: mapping.applyOnShow === true,     // bark mapping: setGlobal applies when the bark is shown, not when it fires (_applyMappingSetGlobal)
        barkOffRoom: mapping.barkOffRoom === true,     // room_entered bark: still shown as an off-room toast when the player has left (presenceRoom)
        barkInRoomOnly: mapping.barkInRoomOnly === true,   // the bark shows only while the NPC is in the player's room (_barkOutOfRoom)
        maxTriggers: mapping.maxTriggers,  // Add max trigger limit
        conversationMode: mapping.conversationMode,  // Add conversation mode (e.g., 'person-chat')
        changeStoryPath: mapping.changeStoryPath,  // Change the NPC's story file
        sendTimedMessage: mapping.sendTimedMessage,  // Send a timed message when event triggers
        sendEmail:     mapping.sendEmail     || null,   // { npc?, knot, delaySeconds?, account? }: an ink contact emails the player
        setGlobal: mapping.setGlobal,        // { varName: value } — set global variables directly
        completeTask: mapping.completeTask,  // taskId or [taskId] — complete tasks directly
        toast: mapping.toast,                // false: completeTask raises no task or aim toast and no chime (default: toast)
        skipTask: mapping.skipTask,          // taskId or [taskId] — mark tasks skipped (can no longer be done)
        unlockTask: mapping.unlockTask,      // taskId or [taskId] — unlock tasks directly
        unlockAim: mapping.unlockAim,        // aimId or [aimId] — unlock aims directly
        unlockDoor: mapping.unlockDoor,      // roomId or [roomId] — unlock doors on the server (persists)
        closeDoor: mapping.closeDoor,        // roomId or [roomId] — shut a gate door now (door-gates.js)
        openMinigame:  mapping.openMinigame  || null,   // a minigame registry type, or { type, minigameData }
        emitEvent:     mapping.emitEvent     || null,   // event name to emit when mapping fires
        emitEventData: mapping.emitEventData || {},     // optional payload for that event
        endingCheck:   mapping.endingCheck === true,    // this mapping opens the ending/debrief: warn first (systems/ending-check.js)
        disableClose:  mapping.disableClose  || false,  // hide × and block Esc for this conversation
        resume:        mapping.resume === true,         // phone-chat: reopen the saved thread, no knot jump
        holdWhileGlobal: typeof mapping.holdWhileGlobal === 'string' && mapping.holdWhileGlobal ? mapping.holdWhileGlobal : null,   // sendTimedMessage / phone-chat: wait (not drop) while this global is truthy (_holdForGlobal)
        skipIfGlobal:  mapping.skipIfGlobal  || null,   // video-call: no call if this global is set at the event or when the call opens
        interrupt:     mapping.interrupt === true,      // video-call: close a minigame opened during the start delay and open anyway
        recheckAtOpen: mapping.recheckAtOpen === true,  // person-chat: read room and condition again when the chat would open (_recheckAtOpenDrops)
        waitUntilIdle: mapping.waitUntilIdle === true,  // person-chat: wait for an idle player, re-check at open, drop past maxWaitMs (_idleChatHold)
        maxWaitMs:     NPCManager.normaliseMaxWaitMs(mapping.maxWaitMs),   // with waitUntilIdle: null means DEFAULT_IDLE_CHAT_MAX_MS
        voiced:        mapping.voiced === true,         // phone-chat: speak the NPC's lines through TTS (F17)
        callLabel:     mapping.callLabel     || null,   // phone-chat voiced call: caption under the caller's name
        onHangUp:      mapping.onHangUp,                // phone-chat ring: "none" = no Call back when ended early (ring.onHangUp wins)
        ring:          mapping.ring          || null,   // phone-chat: an incoming call that rings (plan 3.1)
        videoLabel:    mapping.videoLabel    || null,   // ENG-07 (video-call): meeting-tool label (default SECURE VIDEO LINK)
        participantTag: mapping.participantTag || null, // ENG-07 (video-call): participant tag (e.g. External)
        background:    mapping.background    || null,    // optional background image path
        // NEW ACTION FIELDS [Phase 2-4]
        actions:            Array.isArray(mapping.actions) ? mapping.actions : null,   // apply-actions.js list, run once per firing (E4)
        setVisible:         mapping.setVisible          ?? undefined,
        walkIn:             mapping.walkIn              ?? undefined,   // walk in from out of view (systems/npc-walk.js)
        walkOut:            mapping.walkOut             ?? undefined,   // walk out of view, then hide
        patrolOverride:     mapping.patrolOverride      || null,
        needs:              mapping.needs               || null,
        addCapture:         mapping.addCapture          || null,   // record a credential/foothold into se_captures (merges the npc_used payload)
        setPatrolSpeed:     mapping.setPatrolSpeed      ?? undefined,
        setDwellMultiplier: mapping.setDwellMultiplier  ?? undefined,
        navigateToPlayer:   mapping.navigateToPlayer    || false
      };
  }

  /**
   * Would this handler fire for this event now? The same once-only, maxTriggers,
   * cooldown and condition checks _handleEventMapping applies, without side effects.
   * @returns {{ fire: boolean, reason?: string, eventKey: string, triggered: Object, now: number }}
   */
  _mappingWouldFire(npcId, eventPattern, config, eventData) {
    // Dedup key is per-handler (npc + event pattern + this handler's index in the
    // NPC's eventMappings array) so that onceOnly means "this handler fires once",
    // not "the first handler on this (npc, pattern) pair wins and all siblings die".
    const eventKey = `${npcId}:${eventPattern}:${config.handlerIndex}`;
    const triggered = this.triggeredEvents.get(eventKey) || { count: 0, lastTime: 0 };
    const now = Date.now();
    const result = (fire, reason) => ({ fire, reason, eventKey, triggered, now });

    // Check if this is a once-only event that's already triggered
    // An ask-cue restore mapping (askCueQuiet on game_loaded) is meant to fire once per load. It is no longer
    // saved (noPersist, see _handleEventMapping), but a count an older save carries must not stop it either
    // (item 14: the marker was lost on the second reload). Other askCueQuiet mappings (a verdict on
    // global_variable_changed) keep their saved count: once only across reloads.
    const firedHere = (config.askCueQuiet && eventPattern === 'game_loaded') ? triggered.count - (triggered.restoredCount || 0) : triggered.count;
    if (config.once && firedHere > 0) {
      return result(false, 'once-only handler already fired');
    }

    // Check if max triggers reached
    if (config.maxTriggers && triggered.count >= config.maxTriggers) {
      return result(false, `max triggers (${config.maxTriggers}) reached`);
    }

    // Check cooldown (in milliseconds, default 5000ms = 5s)
    // IMPORTANT: Use ?? instead of || to properly handle cooldown: 0
    const cooldown = config.cooldown !== undefined && config.cooldown !== null ? config.cooldown : 5000;
    if (triggered.lastTime && (now - triggered.lastTime < cooldown)) {
      return result(false, `on cooldown (${cooldown - (now - triggered.lastTime)}ms remaining)`);
    }

    // Check condition if provided (can be string or function)
    if (config.condition) {
      let conditionMet = false;
      if (typeof config.condition === 'function') {
        conditionMet = config.condition(eventData, this.getNPC(npcId));
      } else if (typeof config.condition === 'string') {
        // Safely evaluate condition string without eval() (CSP: unsafe-eval is blocked)
        try {
          conditionMet = safeEvaluateCondition(config.condition, eventData);
        } catch (error) {
          console.error(`❌ Error evaluating condition: ${config.condition}`, error);
          return result(false, 'condition error');
        }
      }
      if (!conditionMet) {
        return result(false, `condition not met: ${config.condition}`);
      }
    }

    // The opener of a closing scene that is resuming, or open again, does not start it a second time from the top
    // (its own event can come round again at load, and its once-only count is saved only when the chat closes)
    const resuming = config.disableClose === true && config.endingCheck === true ? this._sceneResumeLoaded()?.rec : null;
    if (resuming && eventKey === `${resuming.npcId}:${resuming.eventPattern}:${resuming.handlerIndex}`) {
      return result(false, 'its closing scene is resuming after the reload');
    }

    // A closing scene cut off by a reload is about to resume, or is open again (resumeForcedScene): a once-only
    // room-entry row that completes a task or sets a global (the debrief backstop shape) waits, unspent, for its end
    if (config.once && typeof eventPattern === 'string' && eventPattern.startsWith('room_entered') &&
        (config.completeTask || (config.setGlobal && typeof config.setGlobal === 'object' && Object.keys(config.setGlobal).length)) &&
        this._sceneResumeHolds()) {
      // The latest entry wins: a bare room_entered row is judged against the room the player is in now
      const roomId = eventPattern.startsWith('room_entered:') ? eventPattern.slice('room_entered:'.length) : eventData?.roomId;
      this._sceneHeldRows.set(eventKey, { npcId, eventPattern, config, eventData, roomId });
      return result(false, 'condition not met: a closing scene is resuming after the reload');
    }

    return result(true);
  }

  /**
   * A bark held behind a minigame is re-checked when it's released (bark-release-policy.js).
   * This is the "conditions" part: the mapping's `condition` run again against the event's
   * own data (so `globalVars.x` reads the current value), or a timed text's skipIfGlobal.
   * once-only and cooldown are not re-checked: the handler has already fired for this bark.
   * @returns {Function|undefined} undefined when the bark has no conditions
   */
  _barkStillValid(npcId, config, eventData, ownWrites) {
    const condition = config && config.condition;
    if (!condition) return undefined;
    return () => this._evalWithOwnPrev(ownWrites, () => {
      if (typeof condition === 'function') return !!condition(eventData, this.getNPC(npcId));
      return !!safeEvaluateCondition(condition, eventData);
    });
  }

  /**
   * A bark mapping is answering this event now: if the bark will show as a speech bubble over
   * an NPC in view (npc-barks.js answersInView: same room, lit, on camera, no minigame), mark the
   * event's data, so the sender can tell straight after its emit. doors.js refuseAtGate reads
   * `answeredInView` and drops its own refusal notification, which covered the guard's bubble
   * (UX slice 5 R1 M2). Only for a bark that has text now (R2 m4): a plain bark's text, or a
   * knot bark once its ink has given a line, which is known in time only when the story is
   * already loaded (_showBarkFromKnot runs to the end without waiting then). A knot that gives
   * nothing, or ink still loading, leaves the event unmarked, so the refusal keeps its
   * notification and is never silent.
   * Returns the extras the bark carries when marked: the sender's `answerFollowUp` (a gate's
   * lockedHint, shown in the bubble after the line: R2 m3), else null.
   */
  _markAnsweredInView(npcId, eventData) {
    if (!eventData || typeof eventData !== 'object' || Object.isFrozen(eventData)) return null;
    let inView = false;
    try { inView = !!this.barkSystem?.answersInView?.(npcId); } catch (e) { inView = false; }
    if (!inView) return null;
    eventData.answeredInView = true;
    eventData.answeredBy = npcId;
    // One NPC carries the follow-up: the first to answer
    const followUp = eventData.answerFollowUpTaken ? null : (eventData.answerFollowUp || null);
    if (followUp) eventData.answerFollowUpTaken = npcId;
    return { followUp };
  }

  /**
   * Show a mapping's bark `barkDelay` ms after its event (staggered reactions). The
   * mapping's onceOnly, cooldown and actions have already run at the event; only the
   * bark waits. When the delay is up the bark is dropped if its condition (stillValid)
   * no longer holds, or the NPC is knocked out, has changed room (walking out counts)
   * or been hidden. Otherwise showBark takes it as usual, so an open minigame or
   * conversation, including one with this NPC, holds it until it closes. show() is
   * handed a stillValid that repeats the condition, knocked-out and hidden checks, so a
   * held bark is also dropped on release (bark-release-policy.js) if its NPC was knocked
   * out or hidden while it was held. The room check runs only when the delay ends: NPCs
   * keep walking behind a minigame, and a patroller that crosses rooms during a long
   * hold keeps its bark. Timers live with the NPC's delayMs timers, so _cancelDelayedMappings
   * (NPC re-registered or removed, manager destroyed) cancels them too.
   */
  _delayBark(npcId, delayMs, show, stillValid, reaction = null, life = null) {
    if (!(delayMs > 0)) { show(stillValid); return; }
    reaction?.claim();   // B1: this timer lives in _delayedMappings, so a cancel settles the token
    const where = () => {
      const npc = this.getNPC(npcId);
      const room = window.npcBehaviorManager?.getBehavior?.(npcId)?.roomId ?? npc?.roomId ?? null;
      return { room, hidden: npc?.isVisible === false };
    };
    const before = where();
    if (!this._delayedMappings.has(npcId)) this._delayedMappings.set(npcId, new Map());
    const pending = this._delayedMappings.get(npcId);
    const key = `bark:${++this._delayedBarkSeq}`;
    // Why the bark should not show now, or null. Run when the delay ends (with the room
    // check) and again, through stillValid, when a held bark is released (without it).
    const lapse = (checkRoom) => {
      const now = where();
      if (typeof stillValid === 'function' && !stillValid()) return 'condition no longer holds';
      if (window.npcHostileSystem?.isNPCKO?.(npcId)) return 'NPC knocked out';
      if (checkRoom && now.room !== before.room) return `NPC left ${before.room}`;
      if (now.hidden && !before.hidden) return 'NPC hidden';
      return null;
    };
    if (life) {
      if (!this._delayedBarkLives.has(npcId)) this._delayedBarkLives.set(npcId, new Map());
      this._delayedBarkLives.get(npcId).set(key, life);
    }
    pending.set(key, setTimeout(() => {
      pending.delete(key);
      this._delayedBarkLives.get(npcId)?.delete(key);
      const reason = lapse(true);
      if (reason) { console.log(`⏭️ Delayed bark for ${npcId} dropped: ${reason}`); reaction?.settle('lapse'); life?.onDropped?.(); return; }
      show(() => {
        const why = lapse(false);
        if (why) console.log(`⏭️ Held delayed bark for ${npcId} is stale: ${why}`);
        return !why;
      });
    }, delayMs));
  }

  /**
   * Room preload dormancy. Keys that make the NPC act in the world (talk, bark, call, walk, open a
   * minigame, the ending) are held; everything else is state and applies at once. A delayed state
   * effect is therefore never held: its timer fires into here and the state part runs. Held
   * agency is queued per NPC (latest per mapping) with `once` not consumed, and replayed through
   * the normal path by onRoomWoken. `actions[]` is treated as state. Returns true when this call
   * is fully handled here.
   */
  _holdForDormancy(npcId, eventPattern, config, eventData, reaction) {
    if (!window.roomDormancy?.isNpcDormant?.(npcId)) return false;
    // askCue (the toast and marker) is presentation too. `message` is not listed: _buildMappingConfig never copies
    // it into the config, so a mapping's `message` is a dead key and there is nothing to hold. targetKnot is
    // folded into `knot` by _buildMappingConfig, so it is held with `knot` (it moves the NPC's current knot).
    const { agency, idempotent, repeating } = NPCManager.DORMANCY_KEYS;
    const has = (k) => config[k] !== undefined && config[k] !== null && config[k] !== false;
    const heldKeys = agency.filter(has);
    if (!heldKeys.length) return false;
    // Only a mapping that would really fire is held (spent, cooldown, maxTriggers and condition are judged now,
    // so a finished once-only opener is never queued and replayed). The normal path then logs the skip.
    if (!this._mappingWouldFire(npcId, eventPattern, config, eventData).fire) return false;
    // applyOnShow: the whole mapping is agency (its setGlobal applies when the line shows), so no state half runs
    const stateKeys = config.applyOnShow ? [] : idempotent.filter(has);
    const repeatKeys = config.applyOnShow ? [] : repeating.filter(has);
    if (repeatKeys.length) {
      // Not idempotent (a second run would send, emit or add twice): kept as before, the state half runs through
      // the normal bookkeeping and the agency half is held. A reload before wake loses that opener (reported, S3a R1 M3).
      console.warn(`[NPCManager] ${npcId} ${eventPattern}: mixed mapping with non-idempotent keys (${repeatKeys.join(', ')}) held in the old way`);
      const stateConfig = { ...config };
      for (const k of heldKeys) stateConfig[k] = (k === 'endingCheck' ? false : undefined);
      this._handleEventMapping(npcId, eventPattern, stateConfig, { ...(eventData || {}), _heldStateRun: false }, reaction);
    } else if (stateKeys.length) {
      // Mixed mapping: the state half runs now and leaves no trace in triggeredEvents (its once flag is not
      // consumed or persisted); the agency half waits and consumes the original key when it runs at wake.
      const stateConfig = { ...config };
      for (const k of heldKeys) stateConfig[k] = (k === 'endingCheck' ? false : undefined);
      this._handleEventMapping(npcId, eventPattern, stateConfig, { ...(eventData || {}), _heldStateRun: true });
    }
    // The replay keeps the original key, onceOnly, cooldown, maxTriggers and delay: it goes through the
    // normal path at wake, so it is consumed and persisted exactly once, when it actually runs.
    const replay = { ...config };
    // A delayed mapping reaches here after its delay has already run (the listener waits first), so the replay
    // does not wait it again: the pause counts once in total. A mapping that was gated on the player being able to
    // notice it (whenPerceivable / whenInView) goes through those gates again at wake (S3a R2 N1, N2).
    if (config.delayMs > 0) {
      replay.delayMs = 0;
      replay.regate = config.whenPerceivable === true || config.whenInView === true;
    }
    // The legacy mixed path above already counted this key in triggeredEvents, so its replay runs under its own key
    if (repeatKeys.length) Object.assign(replay, { handlerIndex: `${config.handlerIndex}:wake`, once: false, cooldown: 0, delayMs: 0, maxTriggers: undefined });
    if (stateKeys.length || repeatKeys.length) {
      for (const k of [...stateKeys, ...repeatKeys]) replay[k] = (k === 'actions' ? null : undefined);
      replay.emitEventData = {};
    }
    if (!this._dormantHeld) this._dormantHeld = new Map();
    const perNpc = this._dormantHeld.get(npcId) || new Map();
    perNpc.set(`${eventPattern}:${config.handlerIndex}`, { eventPattern, config: replay, eventData: { ...(eventData || {}), _heldStateRun: false }, reaction });
    this._dormantHeld.set(npcId, perNpc);
    return true;
  }

  /** Start the timers held for a room, unless it is still asleep or still only loaded ahead (outdoor). */
  startHeldTimers(roomId) {
    if (window.roomDormancy?.isDormant?.(roomId) || window.roomDormancy?.isBuilding?.(roomId)) return;
    if (window.outdoorRooms?.isAheadHeld?.(roomId)) return;
    const timers = this._heldTimers?.get(roomId);
    if (!timers) return;
    this._heldTimers.delete(roomId);
    for (const start of timers) { try { start(); } catch (e) { console.error('[NPCManager] held timer failed:', e); } }
  }

  /** A room woke: replay what its NPCs held and start the timers that waited for it. */
  onRoomWoken(roomId) {
    this.startHeldTimers(roomId);
    // startHostile NPCs of this room turn hostile now, the way a first reveal does
    for (const [npcId, behavior] of window.npcBehaviorManager?.behaviors || []) {
      if (behavior?._announceRestoredOnWake && this.getNPC(npcId)?.roomId === roomId) {
        // A hostile restored from a save, built while its room slept: its bar and music come now
        behavior._announceRestoredOnWake = false;
        if (behavior.sprite?.visible !== false) window.npcHostileSystem?.announceRestoredHostile?.(npcId, behavior.config?.hostile, behavior);
        else window.npcManager?.recordNpcVisibility?.(npcId, false);
        continue;
      }
      if (!behavior?._startHostileOnReveal || this.getNPC(npcId)?.roomId !== roomId) continue;
      if (behavior.sprite?.visible === false) continue;   // still hidden: the reveal path arms it
      behavior._startHostileOnReveal = false;
      if (!window.npcHostileSystem?.isNPCKO?.(npcId)) behavior.setHostile?.(true);
    }
    if (!this._dormantHeld) return;
    for (const [npcId, held] of [...this._dormantHeld]) {
      if (this.getNPC(npcId)?.roomId !== roomId) continue;
      this._dormantHeld.delete(npcId);
      for (const ev of held.values()) {
        try {
          // The delay already ran before the hold, so it is not waited again. A mapping that was gated on the
          // player noticing it goes back through the same delayed path (delay 0), which re-checks those gates
          if (ev.config.regate) this._scheduleDelayedMapping(npcId, ev.eventPattern, ev.config, ev.eventData);
          else this._handleEventMapping(npcId, ev.eventPattern, ev.config, ev.eventData, ev.reaction);
        } catch (e) { console.error(`[NPCManager] replay of ${ev.eventPattern} for ${npcId} failed:`, e); }
      }
    }
  }

  /**
   * A preview build of this room failed and its sprites were destroyed (S3a R2 N3). Forget what its NPCs held
   * (timers, openers, pending delays), drop their behaviours (the sprites are gone) and unregister them, so a normal
   * load registers them afresh and starts their timers as it always does. Their `triggeredEvents` stay: a state effect
   * that already ran in the preview keeps its onceOnly mark. Returns the NPC ids removed.
   */
  discardRoomNpcs(roomId) {
    const runsAnyway = (n) => n?.npcType === 'phone' || n?.runWhilePreviewed === true || window.gameScenario?.runWhilePreviewed === true;
    // R3 m1: a phone NPC (or a runWhilePreviewed one) is never dormant, so it survives its room's failed preview: it is not
    // unregistered, and the timers held for it start now instead of being dropped
    const keepIds = new Set([...this.npcs.entries()].filter(([, n]) => n?.roomId === roomId && runsAnyway(n)).map(([id]) => id));
    const held = this._heldTimers?.get(roomId) || [];
    this._heldTimers?.delete(roomId);
    for (const start of held) {
      if (!start.npcId || !keepIds.has(start.npcId)) continue;
      try { start(); } catch (e) { console.error('[NPCManager] kept timer failed:', e); }
    }
    const ids = [...this.npcs.entries()].filter(([id, n]) => n?.roomId === roomId && !keepIds.has(id)).map(([id]) => id);
    for (const id of ids) {
      // R3 m2: a delayMs state effect pending on the discarded NPC runs now (its agency half is held, then dropped just below)
      for (const run of [...(this._delayedNow?.get(id)?.values() || [])]) {
        try { run(); } catch (e) { console.error('[NPCManager] pending effect on discard failed:', e); }
      }
      this._dormantHeld?.delete(id);
      // and its needs, hostile and seating state go with it, so a fresh load starts clean
      try { window.npcNeedsSystem?.forgetNpc?.(id); } catch (e) { console.error('needs forget failed:', e); }
      try { window.npcHostileSystem?.forgetNpc?.(id); } catch (e) { console.error('hostile forget failed:', e); }
      this._cancelDelayedMappings(id);
      window.npcBehaviorManager?.behaviors?.delete?.(id);
      this.unregisterNPC(id, { keepTriggers: true });
    }
    // The room's NPCs count as not loaded, so the next loadNPCsForRoom registers them
    window.npcLazyLoader?.loadedRooms?.delete?.(roomId);
    return ids;
  }

  /**
   * Forget everything held for a dormant room (a new game or a scene restart): nothing replays from the last run (S3a R1 m8).
   * Held mappings restored from this load's save are not the last run: create() restores them (game.js, restoreTimedMessages)
   * before initializeRooms calls roomDormancy.reset, so the first reset after a restore keeps the rows that restore made,
   * held or still waiting for their NPC. A later reset forgets them like the rest.
   */
  clearDormancyHolds() {
    this._heldTimers?.clear?.();
    this._dormantHeld?.clear?.();
    const gen = this._heldRestoreUnreset ? this._heldRestoreGen : null;
    const fromThisLoad = (h) => gen !== null && h.restoreGen === gen;
    this._globalHeld = this._globalHeld.filter(fromThisLoad);
    this._restoredGlobalHeldPending = this._restoredGlobalHeldPending.filter(fromThisLoad);
    this._heldRestoreUnreset = false;
    this._globalReleasedTexts.clear();
    this._lastGlobalReleaseAt = this._globalClearedAt = this._globalGatedSince = 0;
  }

  /**
   * holdWhileGlobal (event mapping, top level): the event came while the named global is truthy (m10's hax_jammed), so the
   * whole mapping waits for it to clear instead of firing or being dropped. It sits before the once-only count, setGlobal and the
   * ringer or scripted-call pump, so a held call never reaches _pumpScriptedCallQueue. Persisted with the timed texts
   * (exportTimedMessages `held`) and rebuilt on a reload (restoreTimedMessages); the mapping was never counted, so release
   * judges it afresh, and a game_loaded twin that ran first makes it drop. A second event for the same handler while it is
   * held is ignored.
   */
  _holdForGlobal(npcId, eventPattern, config, eventData, eventKey) {
    if (this._globalHeld.some(h => h.eventKey === eventKey)) return;
    const heldAt = Date.now();
    this._globalHeld.push({
      npcId, eventPattern, config, eventData: { ...(eventData || {}) }, eventKey,
      handlerIndex: config.handlerIndex, heldAt, global: config.holdWhileGlobal,
      // Fixed when held, so every save carries the same value (a growing age would resend the section on every sync)
      heldAtElapsedMs: Math.max(0, Math.round(heldAt - this.gameStartTime))
    });
    console.log(`🔇 ${eventPattern} for ${npcId}: held while ${config.holdWhileGlobal}`);
  }

  /**
   * An event's data as saved with a held mapping: own keys with a short string, finite number or boolean value, 20 at most.
   * Keys starting with `_` are engine flags (_endingConfirmed, _reconcile, ...), never saved: a restored row must not carry one
   * into the release.
   */
  static heldEventDataForSave(data) {
    const out = {};
    if (!data || typeof data !== 'object') return out;
    for (const key of Object.keys(data)) {
      if (Object.keys(out).length >= 20) break;
      if (!key || key.length > 100 || key.startsWith('_')) continue;
      const v = data[key];
      if ((typeof v === 'string' && v.length <= 200) || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[key] = v;
    }
    return out;
  }

  /** The held mappings for exportTimedMessages: no config (rebuilt from the scenario on restore). */
  _exportGlobalHeld() {
    return this._globalHeld.map(h => ({
      npcId: h.npcId,
      eventPattern: h.eventPattern,
      handlerIndex: h.handlerIndex,
      global: h.global,
      heldAtElapsedMs: Number.isFinite(h.heldAtElapsedMs) ? h.heldAtElapsedMs : Math.max(0, Math.round(h.heldAt - this.gameStartTime)),
      eventData: NPCManager.heldEventDataForSave(h.eventData)
    })).concat(this._restoredGlobalHeldPending.map(h => ({   // still waiting for their NPC: kept as saved
      npcId: h.npcId, eventPattern: h.eventPattern, handlerIndex: h.handlerIndex, global: h.global,
      heldAtElapsedMs: h.heldAtElapsedMs, eventData: { ...h.eventData }
    })));
  }

  /**
   * Put one saved held mapping back (restoreTimedMessages). The config is rebuilt from the NPC's own eventMappings[handlerIndex]
   * with the registration builder; the entry is dropped unless that mapping exists with the same eventPattern and the same
   * holdWhileGlobal. Returns 'pending' when the NPC is not registered yet (registerNPC attaches it).
   */
  _restoreGlobalHeldEntry(saved) {
    const npc = this.npcs.get(saved.npcId);
    if (!npc) return 'pending';
    const mapping = this._normalizeEventMappings(npc.eventMappings)[saved.handlerIndex];
    const config = mapping && this._buildMappingConfig(mapping, saved.handlerIndex);
    if (!mapping || mapping.eventPattern !== saved.eventPattern || config.holdWhileGlobal !== saved.global) {
      console.log(`🔇 saved hold dropped: ${saved.eventPattern} for ${saved.npcId} (mapping ${saved.handlerIndex} no longer matches)`);
      return 'dropped';
    }
    const eventKey = `${saved.npcId}:${saved.eventPattern}:${saved.handlerIndex}`;   // as _mappingWouldFire builds it
    const already = this._globalHeld.find(h => h.eventKey === eventKey);
    if (already) {
      if (saved.restoreGen !== undefined) already.restoreGen = saved.restoreGen;   // the save holds it too: kept by the reset
      return 'duplicate';
    }
    const heldAtElapsedMs = saved.heldAtElapsedMs;
    this._globalHeld.push({
      npcId: saved.npcId, eventPattern: saved.eventPattern, config, eventData: { ...saved.eventData }, eventKey,
      handlerIndex: saved.handlerIndex, global: saved.global, heldAtElapsedMs, restoreGen: saved.restoreGen,
      // heldAtElapsedMs counts from the last page's gameStartTime, so most restored rows clamp to now; the sort in
      // _releaseGlobalHolds is stable, so equal heldAt values release in saved (array) order, which is the order they were held
      heldAt: Math.min(Date.now(), this.gameStartTime + heldAtElapsedMs)
    });
    console.log(`🔇 ${saved.eventPattern} for ${saved.npcId}: held while ${saved.global} (restored)`);
    return 'held';
  }

  /** registerNPC: attach the saved held mappings that were waiting for this NPC. */
  _attachRestoredGlobalHeld(npcId) {
    const mine = this._restoredGlobalHeldPending.filter(h => h.npcId === npcId);
    if (!mine.length) return;
    this._restoredGlobalHeldPending = this._restoredGlobalHeldPending.filter(h => h.npcId !== npcId);
    for (const saved of mine) this._restoreGlobalHeldEntry(saved);
  }

  /**
   * Is a call in the way of a release? Connected, ringing, held by the ringer (player busy) or queued behind it, or a scripted
   * scene opening or queued. Texts and calls both wait for these, and the 120 s fallback never counts them.
   */
  _globalReleaseCallGate() {
    const ringer = window.phoneRinger;
    return !!ringer?.callActive?.() || !!ringer?.current?.() || (ringer?.queueLength?.() || 0) > 0
      || this._scriptedCallBusy() || this._scriptedCallQueue.length > 0;
  }

  /**
   * Once a tick: let held items through, one at a time (see _holdForGlobal). Held items are mappings held at their event and
   * timed texts whose delay ran out while the global was on (_checkTimedMessages marks them _globalHeldAt). Nothing goes while a
   * call is connected, ringing, held or queued, a scripted scene is opening or queued, a call is next and the player is busy,
   * or an earlier release's text is still undelivered. The first item waits a 2 s lead after the global clears; then one per
   * phone text gap, oldest first, so a long jam never bursts. A text stuck behind an undelivered text or a busy player for 120 s
   * goes anyway; a call in the way never times out, and a call-gated tick does not count towards the 120 s. A released mapping
   * goes back through _handleEventMapping with its original event data, which judges once, cooldown and the condition against
   * current globals: a stale one is dropped, unspent, and does not use up the gap.
   */
  _releaseGlobalHolds(now = Date.now(), holdState = this._readHoldState(now)) {
    // A text the debrief stop is holding (counting down from before it began) stays put though its global cleared
    const stopSince = this._timedStopSince ?? null;
    const timedHeld = this.timedMessages.filter(m => m._globalHeldAt && !m.delivered && !this._heldByStop(m, stopSince));
    const idle = () => { this._globalClearedAt = 0; this._globalGatedSince = 0; };
    if (!this._globalHeld.length && !timedHeld.length) return idle();
    const ready = [
      ...this._globalHeld.filter(h => !this._skipGlobalSet(h.global)),
      ...timedHeld.filter(m => !this._skipGlobalSet(m.holdWhileGlobal)).map(m => ({ timed: m, heldAt: m._globalHeldAt }))
    ];
    if (!ready.length) return idle();
    if (!this._globalClearedAt) this._globalClearedAt = now;
    const lead = Number.isFinite(Number(this.jamReleaseLeadMs)) ? Number(this.jamReleaseLeadMs) : 2000;
    if (now - this._globalClearedAt < lead) return;
    const gapOwn = Number(this.jamReleaseGapMs);
    const gap = Number.isFinite(gapOwn) && gapOwn >= 0 ? gapOwn : this._phoneTextGapMs();
    ready.sort((a, b) => a.heldAt - b.heldAt);
    const elapsed = now - this.gameStartTime;
    for (const head of ready) {
      const m = head.timed;
      const hold = m && this._timedHold(m, elapsed, holdState);
      if (hold === 'hold') continue;   // its own hold, as in _checkTimedMessages
      // A ringing call goes to the ringer, which presents it with the player busy: it rings inside the open phone, rings over
      // a lock or terminal with Answer holding the call, and waits with a pill while a conversation is open. Holding it here
      // too left it silent after the global cleared. A call with no ring opens through the scripted pump, which closes an
      // open minigame, so that one still waits for the player to be free.
      const goesToRinger = !m && !!head.config.ring && typeof window.phoneRinger?.offer === 'function'
        && this.npcs.get(head.npcId)?.npcType === 'phone';
      const isCall = !m && head.config.conversationMode === 'phone-chat' && !goesToRinger;
      const textPending = this.timedMessages.some(t => this._globalReleasedTexts.has(t.id) && !t.delivered);
      if (this._globalReleaseCallGate()) {
        this._globalGatedSince = 0;
        this._lastGlobalReleaseAt = now;   // the gap counts from when the gate lifts (a call ending), not from the last release
        return;
      }
      if ((isCall && playerIsBusy()) || textPending) {
        if (!this._globalGatedSince) this._globalGatedSince = now;
        // A gate stuck for DEFAULT_WAIT_IDLE_MAX_MS must not hold a text for ever (mirrors waitUntilIdle's cap).
        if (isCall || now - this._globalGatedSince < NPCManager.DEFAULT_WAIT_IDLE_MAX_MS) {
          this._lastGlobalReleaseAt = now;
          return;
        }
      } else {
        this._globalGatedSince = 0;
      }
      const dropsAtOnce = !!m && !!m.skipIfGlobal && this._skipGlobalSet(m.skipIfGlobal);   // a stale text takes no gap
      if (!dropsAtOnce && this._lastGlobalReleaseAt && now - this._lastGlobalReleaseAt < gap) return;
      if (m) {
        const result = this._deliverHeldAware(m, hold, elapsed, holdState);
        if (result === false) continue;   // its NPC is not registered yet: next tick
        m.delivered = true;
        m._globalHeldAt = 0;
        if (result !== 'shown') continue;
        this._lastGlobalReleaseAt = this._lastTimedTextAt = now;
        return;
      }
      this._globalHeld = this._globalHeld.filter(h => h !== head);
      const releaseConfig = {
        ...head.config, delayMs: 0,
        sendTimedMessage: head.config.sendTimedMessage && { ...head.config.sendTimedMessage, delay: 0 }
      };
      const before = this.timedMessages.length;
      const dormantBefore = this._dormantHeldSize();
      const counted = this.triggeredEvents.get(head.eventKey)?.count || 0;
      this._handleEventMapping(head.npcId, head.eventPattern, releaseConfig, { ...head.eventData, _globalHoldRelease: true });
      const ran = (this.triggeredEvents.get(head.eventKey)?.count || 0) > counted;   // the normal path counts every mapping that fires
      const scheduled = this.timedMessages.slice(before);
      if (!ran) {
        const tookOver = this._dormantHeldSize() > dormantBefore;
        console.log(`${tookOver ? '💤 taken over by dormancy at release' : '🔇 dropped at release'}: ${head.eventPattern} for ${head.npcId}`);
        continue;
      }
      // Texts its own skipIfGlobal drops on this tick's delivery pass are not shown, so they use no gap.
      const live = scheduled.filter(t => !(t.skipIfGlobal && this._skipGlobalSet(t.skipIfGlobal)));
      if (scheduled.length && !live.length) continue;
      for (const t of live) this._globalReleasedTexts.add(t.id);
      this._lastGlobalReleaseAt = now;
      return;
    }
  }

  _dormantHeldSize() {
    let n = 0;
    for (const held of this._dormantHeld?.values?.() || []) n += held.size;
    return n;
  }

  // Handle when a mapped event fires
  _handleEventMapping(npcId, eventPattern, config, eventData, reaction = null) {
    this._stampRoomEnteredDispatch(eventPattern, eventData);
    const eventAt = this._eventFirstHandled(eventData);   // a debrief this event opens owns what it sent first
    console.log(`🎯 Event triggered: ${eventPattern} for NPC: ${npcId}`, eventData);
    
    const npc = this.getNPC(npcId);
    if (!npc) {
      console.warn(`⚠️ NPC ${npcId} not found`);
      return;
    }

    // applyOnShow: a reconciliation re-announce must not spend the mapping. Nothing is shown, so the
    // count stays at 0 and the next live event can still fire it.
    if (config.applyOnShow && eventData?._reconcile) return;
    
    // A lockpick catch is addressed to the one NPC who saw it (lockpick-catch.js
    // names it). Every other NPC with a lockpick_used_in_view mapping ignores it,
    // wherever they are.
    if (eventPattern === 'lockpick_used_in_view' && eventData?.npcId && eventData.npcId !== npcId) {
      console.log(`⏭️ Skipping ${eventPattern} for ${npcId}: caught by ${eventData.npcId}`);
      return;
    }

    // A dormant (previewed) room's NPC takes state effects now and holds anything the player could
    // see or hear until its room wakes (room preload plan 15)
    if (!eventData?._heldStateRun && this._holdForDormancy(npcId, eventPattern, config, eventData, reaction)) return;

    // Check if event should be handled (once-only, maxTriggers, cooldown, condition).
    // A confirmed ending re-run (eventData._endingConfirmed, set below) bypasses this: the
    // player already agreed to the ending, so the handler must run even though it has been
    // marked triggered to stop the warning asking twice.
    // The state half of a held mixed mapping was judged by _holdForDormancy and leaves no mark: its
    // once, cooldown and count belong to the agency half, which consumes them when it runs at wake.
    const stateOnly = eventData?._heldStateRun === true;
    const check = stateOnly
      ? { fire: true, eventKey: `${npcId}:${eventPattern}:${config.handlerIndex}`, triggered: { count: 0, lastTime: 0 }, now: Date.now() }
      : this._mappingWouldFire(npcId, eventPattern, config, eventData);
    // A bark of a mixed mapping (bark plus other actions) that was dropped unheard is owed: when the
    // event next comes and the once-only or maxTriggers check alone stops the mapping, the bark runs
    // again by itself. The other actions have run once and are not repeated.
    if (!check.fire && !stateOnly && !eventData?._endingConfirmed && this._barkOwed.has(check.eventKey)
        && /^(once-only|max triggers)/.test(check.reason || '')
        && this._conditionHolds(npcId, config, eventData, this._barkOwed.get(check.eventKey).ownWrites)) {
      const owed = this._barkOwed.get(check.eventKey);
      this._barkOwed.delete(check.eventKey);
      if (Date.now() - owed.at <= NPCManager.OWED_BARK_MAX_MS) {
        console.log(`💬 ${eventPattern} for ${npcId}: re-running the bark dropped unheard`);
        owed.run(eventData, NPCManager.presenceRoom(npcId, npc, eventPattern, config));
        return;
      }
      console.log(`⌛ ${eventPattern} for ${npcId}: the owed bark is too old, forgotten`);
    }
    if (!check.fire && !eventData?._endingConfirmed) {
      console.log(`⏭️ Skipping ${eventPattern} for ${npcId}: ${check.reason}`, eventData);
      return;
    }
    // holdWhileGlobal: the event happened while the hold global is on (the HaX jam, m10). Wait for it to clear instead of
    // firing or being dropped. Nothing is counted or written here: it counts, persists and sets its globals only when it
    // runs at release, through this same path (a stale one is dropped and leaves the mapping unspent).
    if (config.holdWhileGlobal && !eventData?._globalHoldRelease && !eventData?._endingConfirmed && this._skipGlobalSet(config.holdWhileGlobal)) {
      this._holdForGlobal(npcId, eventPattern, config, eventData, check.eventKey);
      return;
    }
    const { eventKey, triggered, now } = check;

    // The ending warning at the point of no return (systems/ending-check.js). A mapping with
    // `endingCheck: true` opens the debrief or a closing scene that cannot be taken back, so when
    // optional objectives are still open the player is asked first, BEFORE any of the mapping's
    // side effects run. "End the mission now" runs the mapping once (through the confirmed re-run
    // below) and the agreed objectives are remembered so the credits never ask again. "Keep going"
    // does not run it: the ending is held (as the credits trigger holds it), so the objectives
    // panel shows an "End the mission" button and the ending runs by itself once nothing optional
    // is open — no soft-lock, whatever the trigger. The handler is marked triggered here so a
    // re-emit of the same trigger (a reload backstop, a room-entry re-emit) does not ask a second
    // time while the question is open or the ending is held; the agreed/held path re-runs it with
    // _endingConfirmed, which bypasses the fire check above. hasHeld also stops a SIBLING mapping
    // (a mission that opens the debrief from several OR'd triggers, m07) asking again once one has
    // already held the ending. Only asked when something is open: endingNeedsAnswer keeps the
    // ordinary synchronous path when the answer is plainly yes.
    if (config.endingCheck && !eventData?._endingConfirmed && window.endingCheck?.hasHeld?.()) {
      // An ending is already held (the player chose "Keep going" at this or a sibling debrief
      // opener). This mapping must neither open the debrief nor ask again: the held ending owns
      // the pending ending, and its own re-run (with _endingConfirmed) is what finally opens it.
      console.log(`[ending-check] mapping ${eventPattern} for ${npcId}: an ending is already held, standing down`);
      return;
    }
    if (config.endingCheck && !eventData?._endingConfirmed && window.endingCheck?.needsAnswer?.()) {
      triggered.count++;
      triggered.lastTime = now;
      this.triggeredEvents.set(eventKey, triggered);
      const proceed = () => this._handleEventMapping(npcId, eventPattern, config, { ...(eventData || {}), _endingConfirmed: true });
      // Identifies this mapping so the hold can be restored after a reload (systems/ending-check.js).
      const persist = { reason: 'mapping', npcId, eventPattern, handlerIndex: config.handlerIndex };
      window.endingCheck.confirm({ reason: 'mapping', persist }).then((endNow) => {
        if (endNow) {
          proceed();
        } else if (window.endingCheck?.hold) {
          window.endingCheck.hold(proceed, { reason: 'mapping', persist });
          console.log(`[ending-check] mapping ${eventPattern} for ${npcId}: keeping going (ending held)`);
        } else {
          proceed();   // no hold available: fail safe to running the ending rather than stranding it
        }
      }, (e) => { console.warn('[ending-check] mapping confirm failed, proceeding', e); proceed(); });
      return;
    }

    // An ending mapping that goes ahead with no question (nothing optional open, or the answer
    // was "End now": commit is idempotent) is the point of no return: hostiles stand down.
    if (config.endingCheck) window.endingCheck?.commitIfNoQuestion?.('mapping');

    console.log(`✅ Event ${eventPattern} conditions passed, triggering NPC reaction`);
    
    // Update triggered tracking (prevLastTime: for undoing it if a fight drops the challenge)
    const prevLastTime = triggered.lastTime;
    triggered.count++;
    triggered.lastTime = now;
    // Handlers limited by onceOnly / maxTriggers are saved to the server
    // (exportTriggeredEvents, sent by state-sync.js) so a reload doesn't replay them.
    // A handler that opens a conversation is saved only once that conversation
    // closes (see _persistTriggerOnClose): a reload mid-scene must let it fire
    // again, or a mission whose progress is in that scene is stranded. In-session
    // dedup is unaffected either way (count is already incremented).
    const opensConversation =
      (config.conversationMode === 'person-chat' && npc.npcType === 'person') ||
      config.conversationMode === 'video-call' ||
      (config.conversationMode === 'phone-chat' && npc.npcType === 'phone');
    // A handler that opens a minigame is saved once that minigame closes normally (below), the
    // same way a conversation is, so a reload mid-exercise lets it fire again.
    const opensMinigame = !!config.openMinigame && !opensConversation;
    // A ring mapping's trigger is saved when the call is offered, not when it closes: from
    // then the beat lives in the ringer (plan 2.7). This is the one place a trigger is persisted.
    const ringerOffers = config.conversationMode === 'phone-chat' && npc.npcType === 'phone'
      && typeof window.phoneRinger?.offer === 'function';
    // This NPC's own knock-out event: its scene is the fight's result and is never held by it
    const ownKOEvent = eventPattern.startsWith('npc_ko') &&
      (eventPattern === `npc_ko:${npcId}` || eventData?.npcId === npcId);
    // A voiced call that meets a fight goes to the ringer: it holds the offer while the fight
    // lasts and saves it as a pending call, so a reload (a KO and Restart) still brings it back.
    // The queue holds only what a reload may lose (text threads, person chats).
    const heldAsCall = ringerOffers && !config.ring && config.voiced === true && !ownKOEvent &&
      this._combatHold();
    const isRing = (!!config.ring && ringerOffers) || heldAsCall;
    // A walk-in or walk-out mapping that leads to a once-only chat (room_entered -> walkIn, npc_arrived
    // -> walkOut, npc_left -> person-chat) is not saved when it fires: a reload mid-walk, between arrival
    // and chat, or during the chat replays the walk once, instead of losing the chat. It is saved
    // when the chat closes (_persistTriggerOnClose -> _flushWalkChain).
    const deferWalk = !isRing && !opensConversation && !opensMinigame && this._deferWalkChain(npcId, npc, config, eventKey);
    // A bark mapping is saved only once its line is shown (_barkLife onShown): a bark held behind a popup
    // and dropped must leave the mapping free to fire again, in this session and after a reload.
    // Bark-only mappings only: a mixed mapping (bark plus setGlobal, actions, captures...) is saved at fire,
    // so a reload can never run its other effects twice. Residue we accept: if the player reloads while
    // such a bark is still owed (held, or dropped unheard), the bark is lost; its effects are not repeated.
    const barkDeferred = !!(config.once || config.maxTriggers) && !stateOnly && !opensConversation && !opensMinigame && !isRing &&
      !deferWalk && NPCManager.speaksBark(config, npc, this.barkSystem) && NPCManager.defersToShow(config);
    if ((config.once || config.maxTriggers) && ((!opensConversation && !opensMinigame) || isRing) && !deferWalk && !barkDeferred) triggered.persist = true;
    // The ask-cue restore mapping is never saved (it runs again at every load, so its count would only grow)
    if (config.askCueQuiet && eventPattern === 'game_loaded') { triggered.persist = false; triggered.noPersist = true; }
    if (!stateOnly) this.triggeredEvents.set(eventKey, triggered);
    const persistOnClose = (config.once || config.maxTriggers) && opensConversation && !isRing
      ? () => this._persistTriggerOnClose(npcId, eventKey)
      : () => {};
    
    // Set global variables if specified. For a ring mapping (R1 m2) snapshot the keys' pre-offer
    // values first: a ring dropped quietly by the `ringWhile` re-check restores them, so the mapping's
    // own latch does not block its twin (or the same trigger later) for a ring that never happened.
    // Keep what the mapping wrote too, so the restore can skip a key something else has since changed.
    const wasHostile = !!window.npcHostileSystem?.isNPCHostile?.(npcId);
    // applyOnShow: the global waits for the bark to be shown (_barkLife onShown). A knot with no story to
    // speak it applies now (with a warning), so a progression latch is never stranded behind a line that cannot show.
    let applyNow = true;
    if (config.applyOnShow && !stateOnly) {
      if (NPCManager.speaksBark(config, npc, this.barkSystem)) applyNow = false;
      else console.warn(`[NPCManager] ${npcId} ${eventPattern}: applyOnShow but no bark can show; setGlobal applies at fire`);
    }
    const applied = applyNow
      ? this._applyMappingSetGlobal(npcId, config, eventData, { isRing })
      : { ownWrites: {}, ringSetGlobalRestore: null };
    const { ownWrites, ringSetGlobalRestore } = applied;
    if (config.askCue) { try { window.askCue?.fire(npcId, { ms: config.askCueMs || undefined, until: config.askCueUntil || undefined, quiet: config.askCueQuiet, awayGlobal: config.askCueAwayGlobal || undefined, awayMs: config.askCueAwayMs || undefined, awayPx: config.askCueAwayPx || undefined }); } catch (e) { console.debug('[npc] ask cue failed', e); } }

    // A reconciliation re-announce (eventData._reconcile, from
    // ObjectivesManager#reconcileCompletedFlagTasks on game_loaded) only needs
    // to catch a story global up to a flag task that completed server-side but
    // whose live objective_task_completed event was missed. It must NOT replay
    // the mapping's player-facing side effects (a call, a timed message, a
    // bark, a minigame): those had their one live moment. setGlobal above has
    // run — guarded on !globalVars.<g> in the scenario, so idempotent, and its
    // global_variable_changed emit drives the normal (non-reconcile) cascade
    // that opens the door. Stop here, before completeTask and the rest.
    if (eventData && eventData._reconcile) return;

    // Unlock tasks directly. Unlocks run before completeTask: a locked task that one mapping both
    // unlocks and completes must be unlocked first, or completeTask (whose first call starts
    // synchronously) leaves it not-locked and unlockTask returns early, so the unlock is never
    // saved (persistUnlock) and its aim is never revealed. (Its reveal toast is queued but dropped
    // by staleIf once the task completes: the completion toast names it.) If unlockTask itself completes the task
    // (_reconcileUnlocked, an event missed while locked), completeTask then finds it completing: the toast
    // still shows (quiet mutes only refusals), but this mapping's "toast": false is not passed on.
    if (config.unlockTask) {
      const tasks = Array.isArray(config.unlockTask) ? config.unlockTask : [config.unlockTask];
      tasks.forEach(taskId => {
        if (window.objectivesManager) {
          window.objectivesManager.unlockTask(taskId);
          console.log(`🔓 Event unlockTask: ${taskId}`);
        }
      });
    }

    // Unlock aims directly (before completeTask, for the same reason as unlockTask above)
    if (config.unlockAim) {
      const aims = Array.isArray(config.unlockAim) ? config.unlockAim : [config.unlockAim];
      aims.forEach(aimId => {
        if (window.objectivesManager) {
          window.objectivesManager.unlockAim(aimId);
          console.log(`🔓 Event unlockAim: ${aimId}`);
        }
      });
    }

    // Complete tasks directly (bypasses broken ink knot jumping)
    // Sequenced (not Promise.all/forEach) so each task's server round-trip
    // finishes before the next starts — two parallel completeTask requests
    // for the same game can otherwise race past each other server-side.
    if (config.completeTask) {
      const tasks = Array.isArray(config.completeTask) ? config.completeTask : [config.completeTask];
      (async () => {
        for (const taskId of tasks) {
          if (window.objectivesManager) {
            await window.objectivesManager.completeTask(taskId, config.toast === false ? { toast: false } : {});
            console.log(`✅ Event completeTask: ${taskId}`);
          }
        }
      })();
    }

    // Skip tasks the story has closed off (completed ones are left alone).
    // Sequenced like completeTask so the server sees one write at a time.
    if (config.skipTask) {
      const tasks = Array.isArray(config.skipTask) ? config.skipTask : [config.skipTask];
      (async () => {
        for (const taskId of tasks) {
          if (window.objectivesManager?.skipTask) {
            await window.objectivesManager.skipTask(taskId);
            console.log(`⏭️ Event skipTask: ${taskId}`);
          }
        }
      })();
    }

    // Unlock doors through the server's NPC unlock path (F19), so the unlock is
    // saved and survives a reload; the bridge updates door sprites and emits
    // door_unlocked_by_npc, as an ink #unlock_door does. One request at a time.
    if (config.unlockDoor && window.NPCGameBridge?.unlockDoor) {
      const rooms = Array.isArray(config.unlockDoor) ? config.unlockDoor : [config.unlockDoor];
      (async () => {
        for (const roomId of rooms) {
          const result = await window.NPCGameBridge.unlockDoor(roomId, npcId);
          console.log(`🔓 Event unlockDoor: ${roomId}`, result?.success ? 'ok' : result?.error);
        }
      })();
    }

    // Shut a gate door now (systems/door-gates.js): "closeDoor": "<room the door leads to>"
    // (or a list). Forced, so it skips the "an NPC is still crossing" hold, but it never
    // closes on a player crossing a doorway the gate lets them through. Ordinary doors are ignored (warning).
    if (config.closeDoor) {
      const rooms = Array.isArray(config.closeDoor) ? config.closeDoor : [config.closeDoor];
      rooms.forEach(roomId => {
        const ok = window.doorGates?.closeNow?.(roomId, { force: true });
        if (ok === undefined) console.warn(`[event mapping] closeDoor: no gate door system loaded (${roomId})`);
        else console.log(`🚪 Event closeDoor: ${roomId}`, ok ? 'closed' : 'not closed');
      });
    }

    // Emit a custom event if specified (enables event chaining from NPC mappings)
    if (config.emitEvent) {
      const payload = config.emitEventData || {};
      window.eventDispatcher?.emit(config.emitEvent, payload);
      console.log(`📡 Event emitEvent: ${config.emitEvent}`, payload);
    }

    // Open a minigame from the starter registry (systems/mapping-minigame.js). Once-only,
    // cooldown, condition and delayMs have already been applied to the mapping as a whole.
    if (config.openMinigame) {
      const persisted = (config.once || config.maxTriggers)
        ? () => { triggered.persist = true; }
        : undefined;
      // window.openMinigameFromMapping is set by systems/mapping-minigame.js (loaded with the starters)
      if (typeof window.openMinigameFromMapping === 'function') {
        window.openMinigameFromMapping(config.openMinigame, { onNormalClose: persisted });
      } else {
        console.warn('[event mapping] openMinigame: the minigame registry is not loaded');
      }
    }

    // [Phase 2] Handle NPC movement override (emergency responses: nurses abandon patrol)
    if (config.patrolOverride && window.npcBehaviorManager) {
      const override = config.patrolOverride;
      const targetTile = override.targetTile;
      const speed = override.speed || 80;  // default patrol speed if not specified
      
      if (targetTile && typeof targetTile.x === 'number' && typeof targetTile.y === 'number') {
        // Convert tile coordinates to world coordinates
        const room = window.rooms ? window.rooms[npc.roomId] : null;
        if (room && room.position) {
          const TILE_SIZE = 32;  // Match constants.js
          const worldX = room.position.x + (targetTile.x * TILE_SIZE);
          const worldY = room.position.y + (targetTile.y * TILE_SIZE);
          // Opt-in "detourPlayer": true: the move is planned round the player and squeezes past after
          // a short hold (the owner 'walk' rules). Without it a scripted move is only held by the
          // player's body, so an NPC walking out of a chat spot can stall 30 s with the player in the way.
          // Off by default, so rushing nurses, guards and other moves meant to be blockable are unchanged.
          if (override.detourPlayer === true) window.npcBehaviorManager.goToAndStay(npcId, worldX, worldY, speed, { owner: 'walk', detourPlayer: true });
          else window.npcBehaviorManager.goToAndStay(npcId, worldX, worldY, speed);
          console.log(`🚶 patrolOverride: ${npcId} → tile(${targetTile.x},${targetTile.y}) = world(${worldX},${worldY}) @ ${speed}px/s`);
        } else {
          console.warn(`⚠️ patrolOverride: Could not resolve room ${npc.roomId} for ${npcId}`);
        }
      } else {
        console.warn(`⚠️ patrolOverride: Invalid targetTile for ${npcId}`, targetTile);
      }
    }

    // Needs control (npc-needs.js): "resume" | "suspend" | { set: { need: level } }.
    // After patrolOverride, so a mapping can move the NPC and then hand it back.
    if (config.needs && window.npcNeedsSystem) {
      // A mapping that also starts a walk is not saved as a hold (see NPCNeedsSystem.control, opts.walks)
      const walks = !!(config.patrolOverride || (config.walkIn !== undefined && config.walkIn !== false) ||
        (config.walkOut !== undefined && config.walkOut !== false));
      window.npcNeedsSystem.control(npcId, config.needs, { walks });
    }

    // Record a capture into se_captures (NPC_NEEDS_SYSTEM.md §13). The static template
    // (targetId, roleLabel, kind, note, ...) is overlaid with the NPC's own usePayload,
    // which rides on an npc_used event as eventData.payload — so the credential comes from
    // the NPC, never from the object that was used. window.recordSECapture is set by
    // apply-actions.js at startup, so no extra static import is pulled into npc-manager.
    if (config.addCapture && typeof window.recordSECapture === 'function') {
      const cap = { ...config.addCapture };
      const payload = eventData && eventData.payload;
      if (payload && typeof payload === 'object') Object.assign(cap, payload);
      window.recordSECapture(cap);
    }

    // [Phase 3] Handle NPC visibility toggle (delayed NPC appearance)
    if (config.setVisible !== undefined && window.npcBehaviorManager) {
      const visible = config.setVisible === true || config.setVisible === 'true';
      // m01 R6 (B): a hide ends any walk first. A walk-in left running behind a hidden sprite stalled,
      // then timed out and showed the NPC at its target with npc_arrived, wherever the player had gone.
      // A walk-out on camera fades where it stands instead of blinking out; the fade hides it.
      const cut = !visible && typeof window.npcBehaviorManager.cancelWalk === 'function'
        ? window.npcBehaviorManager.cancelWalk(npcId) : null;
      // 'fading': the walk's fade hides it. 'left': hideAndHome already hid it and emitted npc_left, so a
      // second hide here could override an npc_left mapping that shows or walks it in.
      if (cut === 'fading') this.recordNpcVisibility(npcId, false, { persistOnly: true });
      else if (cut !== 'left') window.npcBehaviorManager.setNPCVisible(npcId, visible);
      console.log(`👁️ setVisible: ${npcId} → ${visible ? 'VISIBLE' : 'HIDDEN'}`);
    }

    // Walk-in / walk-out (systems/npc-walk.js, installed on the behaviour manager by game.js).
    // A walk-in defers this mapping's conversation and bark until the NPC arrives; a
    // walk-out starts the walk and lets the bark play at once. Without the walk module
    // (node harnesses, an import still in flight) both fall back to setVisible.
    let walkInPending = null;
    const bm = window.npcBehaviorManager;
    const wantsWalk = (config.walkIn !== undefined && config.walkIn !== false) ||
      (config.walkOut !== undefined && config.walkOut !== false);
    // The walk module installs a moment after the scene starts. A trigger that fires first (the player
    // starts in the vault, so room_entered comes during bootstrap) used to find no manager, or no
    // walkNPCIn, and either did nothing or just showed the NPC with no npc_arrived: the chain never
    // started. Wait for the install (window.npcWalkReady) and then run it for real. Without that promise
    // (node harnesses) the old fallbacks below apply.
    const walkReady = wantsWalk && (!bm || typeof bm.walkNPCIn !== 'function') &&
      typeof window.npcWalkReady?.then === 'function' ? window.npcWalkReady : null;
    if (walkReady) {
      console.log(`⏳ walk mapping for ${npcId} waits for the walk module`);
      walkInPending = walkReady.then(() => {
        const bm2 = window.npcBehaviorManager;
        let how;
        if (config.walkIn !== undefined && config.walkIn !== false && bm2) {
          const o = (config.walkIn && typeof config.walkIn === 'object') ? config.walkIn : {};
          how = typeof bm2.walkNPCIn === 'function' ? bm2.walkNPCIn(npcId, o) : (bm2.setNPCVisible(npcId, true), 'instant');
        }
        if (config.walkOut !== undefined && config.walkOut !== false && bm2) {
          const o = (config.walkOut && typeof config.walkOut === 'object') ? config.walkOut : {};
          if (typeof bm2.walkNPCOut === 'function') bm2.walkNPCOut(npcId, o);
          else bm2.setNPCVisible(npcId, false);
        }
        return how;
      });
    } else {
      if (config.walkIn !== undefined && config.walkIn !== false && bm) {
        const opts = (config.walkIn && typeof config.walkIn === 'object') ? config.walkIn : {};
        if (typeof bm.walkNPCIn === 'function') {
          const p = bm.walkNPCIn(npcId, opts);
          if (p && typeof p.then === 'function' && !p.immediate) walkInPending = p;
        } else {
          bm.setNPCVisible(npcId, true);
        }
      }
      if (config.walkOut !== undefined && config.walkOut !== false && bm) {
        const opts = (config.walkOut && typeof config.walkOut === 'object') ? config.walkOut : {};
        if (typeof bm.walkNPCOut === 'function') bm.walkNPCOut(npcId, opts);
        else bm.setNPCVisible(npcId, false);
      }
    }

    // Scenario actions (apply-actions.js): hint, take_off, remove_item, remove_world_item,
    // start_patrol and the rest, run once per firing after the mapping's own condition,
    // once-only and cooldown. Each action's own `condition` is read by applyActions.
    // They run AFTER patrolOverride, setVisible, walkIn and walkOut (E4 R1 M2), so a
    // resume_patrol or start_patrol in the same mapping has the last word on the NPC's move
    // (a walk-in in progress refuses it, with a warning) and a hint follows a setVisible.
    // A mapping can fire again around a reload (a onceOnly one that opens a chat is saved only
    // when the chat closes) or after a dropped ring (its setGlobal is rolled back, its actions
    // are not), so list only repeat-safe actions (take-backs, take_off); a hint shows twice
    // and a give_item gives twice (E4 R1 m5).
    // window.applyActions is set by apply-actions.js at startup (no static import here).
    if (Array.isArray(config.actions) && config.actions.length) {
      if (typeof window.applyActions === 'function') {
        try { window.applyActions(config.actions, { source: 'event_mapping' }); }
        catch (e) { console.warn(`[event mapping] actions failed for ${npcId}:`, e); }
      } else {
        console.warn('[event mapping] actions: applyActions is not loaded');
      }
    }

    // [Phase 4] Handle patrol speed override (accelerate/decelerate during incidents)
    if (config.setPatrolSpeed !== undefined && window.npcBehaviorManager) {
      const speed = config.setPatrolSpeed;
      if (typeof speed === 'number' && speed > 0) {
        window.npcBehaviorManager.setBehaviorState(npcId, 'patrolSpeed', speed);
        console.log(`⚡ setPatrolSpeed: ${npcId} → ${speed}px/s`);
      } else {
        console.warn(`⚠️ setPatrolSpeed: Invalid speed value for ${npcId}`, speed);
      }
    }

    // [Phase 4] Handle waypoint dwell time override (reduce pause time at stations)
    if (config.setDwellMultiplier !== undefined && window.npcBehaviorManager) {
      const multiplier = config.setDwellMultiplier;
      if (typeof multiplier === 'number' && multiplier > 0) {
        window.npcBehaviorManager.setBehaviorState(npcId, 'dwellMultiplier', multiplier);
        console.log(`⏱️ setDwellMultiplier: ${npcId} → ${multiplier}x original dwell time`);
      } else {
        console.warn(`⚠️ setDwellMultiplier: Invalid multiplier for ${npcId}`, multiplier);
      }
    }

    // Update NPC's current knot if specified (use targetKnot or knot for backwards compatibility)
    // A ring mapping leaves it alone: the call knot is set when the call opens (the ringer
    // adapter's openCall), so a declined or missed ring never leaves the thread on it (A2b R2 M1).
    const knotToSet = config.targetKnot || config.knot;
    // Remembered so a scripted scene this mapping opens can put it back if the scene is dropped
    const knotMove = (knotToSet && !isRing) ? { from: npc.currentKnot, set: knotToSet } : null;
    if (knotToSet && !isRing) {
      npc.currentKnot = knotToSet;
      console.log(`📍 Updated ${npcId} current knot to: ${knotToSet}`);
    }
    
    // Change NPC's story path if specified (switches conversation to different Ink file)
    if (config.changeStoryPath) {
      console.log(`📖 BEFORE changeStoryPath - npc.storyPath: ${npc.storyPath}, npc.storyJSON exists: ${!!npc.storyJSON}`);
      npc.storyPath = config.changeStoryPath;
      // Clear cached story state so new story loads fresh
      delete npc.storyState;
      delete npc.storyJSON;
      // Clear cached InkEngine so it reloads with new story
      if (this.inkEngineCache.has(npcId)) {
        this.inkEngineCache.delete(npcId);
      }
      // Clear ALL conversation history (new timed message will be added fresh)
      this._phoneNeedsWhole.add(npcId);
      this.conversationHistory.set(npcId, []);
      console.log(`📖 AFTER changeStoryPath - npc.storyPath: ${npc.storyPath}, npc.storyJSON exists: ${!!npc.storyJSON}`);
      console.log(`📖 Changed ${npcId} story path to: ${config.changeStoryPath} (cleared all caches and history)`);
    }
    
    // Send timed message if specified. The mapping's delay counts from this event,
    // so convert it to a triggerTime (scheduleTimedMessage measures from game start).
    if (config.sendTimedMessage) {
      const msgConfig = config.sendTimedMessage;
      this.scheduleTimedMessage({
        id: `map:${eventKey}:${now}`,
        npcId: npcId,
        text: msgConfig.message,
        triggerTime: (Date.now() - this.gameStartTime) + (msgConfig.delay || 0),
        armedAt: NPCManager._armStamp(),
        phoneId: npc.phoneId,
        targetKnot: msgConfig.targetKnot || null,
        skipIfGlobal: msgConfig.skipIfGlobal || null,   // checked at delivery, not at the event
        holdWhileGlobal: config.holdWhileGlobal || null,   // a text whose delay runs out while the global is on waits too
        deliverWhileTalking: msgConfig.deliverWhileTalking === true,
        urgent: msgConfig.urgent === true,
        overMinigame: msgConfig.overMinigame === true,
        waitUntilIdle: msgConfig.waitUntilIdle === true,
        maxWaitMs: NPCManager.normaliseMaxWaitMs(msgConfig.maxWaitMs)
      });
      console.log(`📨 Scheduled timed message for ${npcId}: "${msgConfig.message}" (delay: ${msgConfig.delay}ms, targetKnot: ${msgConfig.targetKnot || 'default'})`);
    }
    
    // Ink-driven email (README_scenario_design.md "Ink-driven email"): a contact's story starts a
    // thread. `npc` defaults to the NPC that owns this mapping.
    if (config.sendEmail && typeof config.sendEmail === 'object') {
      const se = config.sendEmail;
      import('./mail-ink.js').then((m) => {
        m.queuePlainEmail(window.mailScheduler, window.gameScenario, {
          npcId: typeof se.npc === 'string' && se.npc ? se.npc : npcId,
          knot: se.knot, delaySeconds: Number(se.delaySeconds) || 0,
          accountId: typeof se.account === 'string' ? se.account : null
        });
      }).catch((e) => console.warn('[event mapping] sendEmail failed', e));
    }

    // The speech tail: with a walk-in still walking it runs on arrival (see walkInPending)
    const speak = () => {
    // Debug: Log the full config to see what we're working with
    console.log(`🔍 Event config for ${eventPattern}:`, {
      conversationMode: config.conversationMode,
      npcType: npc.npcType,
      knot: config.knot,
      fullConfig: config
    });
    
    // The conversation a mapping opens, if it opens one (see _openMappingConversation)
    if (this._openMappingConversation(npcId, npc, eventPattern, config, eventData,
        { ownKOEvent, wasHostile, ownWrites, isRing, ringSetGlobalRestore, persistOnClose, eventKey,
          prevLastTime, heldAsCall, knotMove, eventAt: Math.min(eventAt, now) })) {
      if (barkDeferred && !triggered.noPersist) triggered.persist = true;   // not a bark after all: saved as before
      return;
    }


    // The bark, if the mapping has one. Its once-only count is spent when the line is shown and given
    // back when it is dropped unheard (_barkLife).
    this._speakMappingBark(npcId, npc, eventPattern, config, eventData, reaction,
      stateOnly ? null : this._barkLife({ npcId, npc, eventPattern, config, eventKey, now, prevLastTime, barkDeferred, eventData, ownWrites }),
      NPCManager.presenceRoom(npcId, npc, eventPattern, config));

    console.log(`[NPCManager] Event '${eventPattern}' triggered for NPC '${npcId}' → knot '${config.knot}'`);
    };
    if (walkInPending) {
      // B1: the speech tail owns the reaction token from here
      reaction?.claim();
      // A cancelled walk-in (a walk-out took over) says nothing, and nor does one knocked out on the way
      walkInPending.then((how) => { if (how !== 'cancelled' && how !== 'ko') speak(); else reaction?.settle('cancelled'); })
        .catch((e) => { console.warn(`⚠️ walkIn ${npcId} failed, speaking now`, e); speak(); });
      return;
    }
    speak();
  }
  

  /**
   * Does this mapping answer with a bark that the bark system will take (text, or a knot with a story)?
   * Static so the persist decision in _handleEventMapping and the bark itself judge it the same way.
   */
  static speaksBark(config, npc, barkSystem) {
    return !!(barkSystem && config && (config.bark || config.message || (config.knot && npc?.storyPath)));
  }

  /** The mapping's `condition` read against this event now (true when it has none). */
  _conditionHolds(npcId, config, eventData, ownWrites) {
    const condition = config && config.condition;
    if (!condition) return true;
    try {
      return this._evalWithOwnPrev(ownWrites, () => {
        if (typeof condition === 'function') return !!condition(eventData, this.getNPC(npcId));
        return !!safeEvaluateCondition(condition, eventData);
      });
    } catch (e) { return false; }
  }

  /**
   * Read a condition with this mapping's own setGlobal writes put back for the moment, so a latch
   * the mapping itself set at fire cannot block its own owed or held line (same restore as
   * _heldMappingStillValid).
   */
  _evalWithOwnPrev(ownWrites, fn) {
    const globals = window.gameState?.globalVariables;
    const saved = [];
    try {
      if (globals && ownWrites) {
        for (const [k, w] of Object.entries(ownWrites)) {
          if (w && globals[k] === w.wrote) { saved.push([k, globals[k]]); globals[k] = w.prev; }
        }
      }
      return fn();
    } finally {
      if (globals) for (const [k, v] of saved) globals[k] = v;
    }
  }

  /**
   * Once-only commit for a mapping's bark. onShown spends the count (saves it to the server when the
   * mapping is once/maxTriggers); onDropped, run when the bark is dropped unheard (stale on release,
   * no text, a lapsed delay), gives it back.
   *  - Bark-only mapping (no setGlobal, completeTask, actions or other effect, no askCue): the trigger
   *    count and lastTime are rolled back, so the next event fires the mapping again whole.
   *  - Mixed mapping (a bark plus other effects): its other effects have run once and must not repeat,
   *    so the count stays and the bark alone is owed (_barkOwed); the next event that only the
   *    once-only/maxTriggers check stops runs the bark again, and nothing else.
   * Only the delta of one integer count per mapping key moves, so the synced export stays bounded.
   */
  _barkLife({ npcId, npc, eventPattern, config, eventKey, now, prevLastTime, barkDeferred, eventData, ownWrites }) {
    if (!NPCManager.speaksBark(config, npc, this.barkSystem)) return null;
    const barkOnly = NPCManager.defersToShow(config);
    const roomEnteredSeq = eventData?._roomEnteredSeq ?? null;
    // m1: a deferred bark counts as pending until it is shown or dropped; the export holds back pending
    // counts (exportTriggeredEvents), so the server never has a count for a line nobody heard.
    // One integer on the trigger record, not a list.
    let ended = null;   // null | 'shown' | 'dropped'
    let owedAt = null;  // first drop time; a re-drop keeps it so the 180 s expiry is not refreshed
    const endPending = () => {
      const t = this.triggeredEvents.get(eventKey);
      if (barkDeferred && t && t.pendingBarks > 0) t.pendingBarks--;
    };
    { const t0 = this.triggeredEvents.get(eventKey); if (barkDeferred && t0) t0.pendingBarks = (t0.pendingBarks || 0) + 1; }
    const life = {
      ownWrites: ownWrites || {},
      roomEnteredSeq,
      eventKey,
      barkDelay: Number(config.barkDelay) || 0,
      order: Number(config.handlerIndex) || 0,
      onShown: () => {
        if (ended) return;
        ended = 'shown';
        endPending();
        this._markExchangeShown(roomEnteredSeq, eventKey);
        this._barkOwed.delete(eventKey);
        // applyOnShow: the global is written now, before the persist flag, so it and the count go in the same sync
        // Its announce counts from this run's start, so a debrief it opens owns the text the run armed before the show
        if (config.applyOnShow) Object.assign(life.ownWrites, this._applyMappingSetGlobal(npcId, config, eventData, { announcedFrom: now }).ownWrites);
        const t = this.triggeredEvents.get(eventKey);
        if (barkDeferred && t && !t.noPersist) t.persist = true;
      },
      // A fresh fire of a repeating mapping replaced this wait: it is no longer pending, and the count stays
      // (the newer fire owns the line), so the export is not held back by a wait nothing will end
      onSuperseded: () => {
        if (ended) return;
        ended = 'dropped';
        endPending();
      },
      // keepCooldown: a knot that gave no text or failed rolls the count back but keeps lastTime, so the
      // cooldown still stops it re-running its knot on every event (n1)
      onDropped: ({ keepCooldown = false } = {}) => {
        // A line that was shown is never re-owed, even if a late onDropped arrives
        if (ended === 'shown') return;
        const first = ended !== 'dropped';
        if (first) { ended = 'dropped'; endPending(); }
        // A mixed mapping's owed bark that drops again (an owed re-run lapsed) is owed again, until it expires
        if (!first && barkOnly) return;
        if (barkOnly) {
          const t = this.triggeredEvents.get(eventKey);
          if (!t || !(t.count > 0)) return;
          t.count--;
          if (!keepCooldown && t.lastTime === now) t.lastTime = prevLastTime || 0;
          console.log(`↩️ Bark of ${eventPattern} for ${npcId} dropped unheard: trigger released`);
          return;
        }
        if (owedAt == null) owedAt = Date.now();
        this._barkOwed.set(eventKey, { at: owedAt, ownWrites: life.ownWrites, run: (ed, room) => this._speakMappingBark(npcId, npc, eventPattern, config, ed, null, life, room) });
        console.log(`↩️ Bark of ${eventPattern} for ${npcId} dropped unheard: owed on the next event`);
      },
      // NPC left, hidden or KO while a presence line waited: never owe (an owed mixed line
      // would toast on a later entry once presenceRoom is null). Bark-only and applyOnShow
      // get the count back; a mixed mapping keeps its count so its effects do not re-run.
      onGone: () => {
        if (ended === 'shown') return;
        const first = ended !== 'dropped';
        if (first) { ended = 'dropped'; endPending(); }
        this._barkOwed.delete(eventKey);
        if (!barkOnly) {
          console.log(`↩️ Bark of ${eventPattern} for ${npcId} dropped: speaker gone, not owed`);
          return;
        }
        if (!first) return;
        const t = this.triggeredEvents.get(eventKey);
        if (!t || !(t.count > 0)) return;
        t.count--;
        if (t.lastTime === now) t.lastTime = prevLastTime || 0;
        console.log(`↩️ Bark of ${eventPattern} for ${npcId} dropped: speaker gone, trigger released`);
      }
    };
    return life;
  }

  /**
   * Same door rule as room-hearing.js openDoorHearing (a linked room whose doors are not shut), kept
   * here as a few lines because a new static import in this file would have to go in every test
   * harness copy list. Keep in step with room-hearing.js.
   */
  static _openDoorAdjacent(roomId, playerRoom) {
    const w = typeof window !== 'undefined' ? window : {};
    if (!roomId || !playerRoom) return false;
    if (roomId === playerRoom) return true;
    const connections = w.gameScenario?.rooms?.[playerRoom]?.connections || {};
    const linked = Object.values(connections).some(v => (Array.isArray(v) ? v : [v]).includes(roomId));
    if (!linked) return false;
    const shut = [playerRoom, roomId].some(r => (w.rooms?.[r]?.doorSprites || [])
      .some(d => d && d.active !== false && d.doorProperties && d.doorProperties.connectedRoom === (r === playerRoom ? roomId : playerRoom) && !d.doorProperties.open));
    return !shut;
  }

  /**
   * Chatter's far radius (room-hearing.js CHATTER_FAR): beyond this a neighbouring-room line is at
   * the floor volume. Inlined for the same harness reason as _openDoorAdjacent.
   */
  static DOOR_HEARING_FAR = 480;

  /** Distance from the player to the NPC sprite, or null when either is missing. Same measure as chatter. */
  static _npcPlayerDistance(npcId) {
    const w = typeof window !== 'undefined' ? window : {};
    const sprite = w.npcBehaviorManager?.getBehavior?.(npcId)?.sprite;
    const pl = w.player;
    if (!sprite || !pl) return null;
    const p = pl.body?.center || { x: pl.x, y: pl.y };
    if (!Number.isFinite(p?.x) || !Number.isFinite(sprite.x)) return null;
    return Math.hypot(p.x - sprite.x, p.y - sprite.y);
  }

  /**
   * Heard through an open door: the player is in a room joined to the NPC's room by an open door,
   * AND within chatter's far radius of the speaker. A used door alone is not enough.
   */
  static _hearsThroughOpenDoor(roomId, playerRoom, npcId) {
    if (!NPCManager._openDoorAdjacent(roomId, playerRoom)) return false;
    if (roomId === playerRoom) return true;
    const d = NPCManager._npcPlayerDistance(npcId);
    return Number.isFinite(d) && d <= NPCManager.DOOR_HEARING_FAR;
  }

  /**
   * A bark whose once count waits for the show: bark-only, or a bark whose only other effect is a
   * setGlobal the mapping has opted to apply on show (applyOnShow).
   */
  static defersToShow(config) {
    return NPCManager.isBarkOnly(config)
      || (config.applyOnShow === true && NPCManager.isBarkOnly({ ...config, setGlobal: undefined }));
  }

  /**
   * The room a presence bark belongs to, or null. A presence bark is a person NPC's bark on
   * `room_entered:<R>` while the NPC is in R: it is for whoever is there, so if the player has left R
   * when it is about to show, it is dropped (and owed or released), not sent to an off-room toast.
   * `barkOffRoom: true` keeps the toast.
   */
  static presenceRoom(npcId, npc, eventPattern, config) {
    if (npc?.npcType !== 'person' || config?.barkOffRoom || typeof eventPattern !== 'string') return null;
    if (!eventPattern.startsWith('room_entered:')) return null;
    const room = eventPattern.slice('room_entered:'.length);
    const w = typeof window !== 'undefined' ? window : {};
    const npcRoom = w.npcBehaviorManager?.getBehavior?.(npcId)?.roomId ?? npc.roomId ?? null;
    return room && npcRoom === room ? room : null;
  }

  /**
   * Run a mapping's setGlobal: the write, the open chat's story, the sync delta, the
   * global_variable_changed emit. At fire, or on show for an applyOnShow mapping.
   * @returns {{ownWrites: object, ringSetGlobalRestore: object|null}}
   */
  _applyMappingSetGlobal(npcId, config, eventData, { isRing = false, announcedFrom = null } = {}) {
    let ringSetGlobalRestore = null;
    const ownWrites = {};   // what this mapping wrote, for the held conversation's re-check
    if (config.setGlobal && window.gameState?.globalVariables) {
      if (isRing) ringSetGlobalRestore = {};
      let globalChanged = false;
      // Every key is written before any is announced: the live game keeps no key order in one setGlobal
      // (jsonb), so a listener on one key must already see the others
      const announce = [];
      Object.entries(config.setGlobal).forEach(([varName, value]) => {
        const oldValue = window.gameState.globalVariables[varName];
        if (oldValue !== value) globalChanged = true;
        ownWrites[varName] = { wrote: value, prev: oldValue };
        if (isRing) ringSetGlobalRestore[varName] = { wrote: value, prev: oldValue };
        window.gameState.globalVariables[varName] = value;
        console.log(`🌐 Event setGlobal: ${varName} = ${value}`);
        // The open chat's story too, so a choice still on screen reads the new value (a step-away beat that
        // lapsed to 'silent' while its chat was open). Same value, so no second event is emitted. Not when the
        // event came from that same story's own ink: inkjs reports its assignments after Continue(), and a
        // write back here would beat a later assignment to this name in the same passage (R1 m2).
        const openMg = window.MinigameFramework?.currentMinigame;
        const fromOpenChat = !!eventData?.source && eventData.source === (openMg?.npcId ?? openMg?.currentNPCId ?? null)
          && eventData.name === varName;   // only the very variable the ink set (a mapping's write of another one still lands, LATECLICK R2 m1)
        if (!fromOpenChat) window.stateSync?.writeGlobal?.(varName, value, { openChat: true });
        if (window.npcConversationStateManager) {
          window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
        }
        announce.push({ name: varName, value, oldValue });
      });
      // A listener may write a later key of this set: its write stands
      // A key a listener has since changed is skipped: that write announced itself.
      // announcedFrom (applyOnShow): each announce counts as handled from the mapping run's start (_eventFirstHandled)
      if (Number.isFinite(announcedFrom)) {
        if (!this._eventSeenAt) this._eventSeenAt = new WeakMap();
        announce.forEach(data => this._eventSeenAt.set(data, Math.min(announcedFrom, Date.now())));
      }
      announce.forEach(data => {
          if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
      });
      // Save the change soon instead of at the next 30 s sync. A mapping's other effects
      // reach the server at once (setVisible posts update_npc_state), so a tab killed before
      // the sync (a crash, or a closed browser, where no pagehide flush runs) came back with
      // the effect but not the global. requestSoon is the normal delta sync, debounced (one
      // sync per burst of mappings, at most 1.5 s after the first), and a sync with nothing
      // changed sends nothing.
      if (globalChanged) window.stateSync?.requestSoon?.();
    }
    return { ownWrites, ringSetGlobalRestore };
  }

  /** True when the bark is the mapping's only effect (see _barkLife). */
  static isBarkOnly(config) {
    const { agency, idempotent, repeating } = NPCManager.DORMANCY_KEYS;
    const other = [...idempotent, ...repeating, ...agency.filter(k => !['knot', 'bark'].includes(k))];
    return !other.some(k => {
      const v = config[k];
      return v !== undefined && v !== null && v !== false && !(Array.isArray(v) && v.length === 0);
    });
  }

  /**
   * `barkInRoomOnly: true` (T5 tide events: everyone runs, only those in the player's room shout): the bark shows
   * only while the NPC is in the room the player is in; otherwise it is dropped, never an off-room toast. The rest
   * of the mapping (setGlobal, walkOut) runs as ever. True when the bark was dropped.
   */
  _barkOutOfRoom(npcId, npc, config, eventPattern, reaction, life) {
    if (config?.barkInRoomOnly !== true) return false;
    const w = typeof window !== 'undefined' ? window : {};
    const npcRoom = w.npcBehaviorManager?.getBehavior?.(npcId)?.roomId ?? npc?.roomId ?? null;
    if (npcRoom && NPCManager.playerStillInRoom(npcRoom)) return false;
    console.log(`⏭️ Bark of ${eventPattern} for ${npcId} dropped: barkInRoomOnly and the player is not in ${npcRoom || 'its room'}`);
    reaction?.settle('lapse');
    life?.onDropped?.();
    return true;
  }

  /**
   * KB1: would this mapping's bark be spoken by a person who is knocked out? Their own npc_ko line
   * still plays, a phone speaker is not a body, and an applyOnShow row is left alone (as in
   * _speakerGoneCard): its global is written only when the line shows.
   */
  _speakerDown(npcId, npc, eventPattern, eventData, config) {
    if (config?.applyOnShow === true || npc?.npcType !== 'person') return false;
    if (typeof eventPattern === 'string' && eventPattern.startsWith('npc_ko') &&
      (eventPattern === `npc_ko:${npcId}` || eventData?.npcId === npcId)) return false;
    try { return !!window.npcHostileSystem?.isNPCKO?.(npcId); } catch (e) { return false; }
  }

  /**
   * KB1: a person who is knocked out says nothing. Their mapping's bark is dropped as a delayed bark's
   * is when its speaker is down (_delayBark): the due-reaction token settles and life.onDropped gives
   * the line back (bark-only) or owes it (mixed). The rest of the mapping has already run. True when
   * dropped.
   */
  _barkSpeakerKO(npcId, npc, eventPattern, eventData, config, reaction, life) {
    if (!this._speakerDown(npcId, npc, eventPattern, eventData, config)) return false;
    console.log(`⏭️ Bark of ${eventPattern} for ${npcId} dropped: NPC knocked out`);
    reaction?.settle('lapse');
    life?.onDropped?.();
    this._clearEarshotWait(life);
    return true;
  }

  /**
   * KB1: an undelayed bark held behind a chat or minigame is asked on release whether its speaker has
   * gone down since (a delayed one is already asked, by _delayBark). Wraps the condition check.
   */
  _validUnlessDown(npcId, npc, eventPattern, eventData, config, stillValid) {
    if (Number(config.barkDelay) > 0 || npc?.npcType !== 'person') return stillValid;
    return () => !this._speakerDown(npcId, npc, eventPattern, eventData, config) &&
      (typeof stillValid !== 'function' || stillValid() !== false);
  }

  /**
   * A presence bark (see presenceRoom) whose player has left the room by the time it is about to show is
   * dropped unheard, not sent to an off-room toast: the line is given back (bark-only, applyOnShow) or
   * owed (mixed), so it plays when the player is back. A player in a room joined by an open door can
   * still hear it, so that counts as heard and the bark shows. True when the bark lapsed.
   */
  _presenceLapsed(npcId, presenceRoom, eventPattern, reaction, life) {
    if (!presenceRoom) return false;
    const w = typeof window !== 'undefined' ? window : {};
    const here = w.currentPlayerRoom || w.lastPlayerRoom;
    if (!here || here === presenceRoom) return false;   // between rooms with no last room: not a lapse
    if (NPCManager._hearsThroughOpenDoor(presenceRoom, here, npcId)) return false;
    // A staggered room-entry exchange: if a sibling line already played, the rest toast rather than
    // replaying a fragment; if none played, they drop and the whole exchange starts again on return.
    if (this._exchangeRemainderHeard(eventPattern, life)) return false;
    console.log(`⏭️ Presence bark of ${eventPattern} for ${npcId} dropped: the player left ${presenceRoom}`);
    reaction?.settle('lapse');
    life?.onDropped?.();
    this._clearEarshotWait(life);
    return true;
  }

  /**
   * Can the player see and hear this presence bark's speaker now? In the same room: the speaker's head
   * on camera (viewFacts.onCamera, the bubble's rule) AND within chatter's far radius (DOOR_HEARING_FAR,
   * the chatter measure). In another room: yes here, because _presenceLapsed ruled first (an open door
   * within earshot shows, otherwise dropped). No bubble layer or no live sprite: yes (old behaviour).
   * Mid door crossing: not yet.
   */
  static _presenceHeard(npcId, presenceRoom) {
    if (!presenceRoom) return true;
    const w = typeof window !== 'undefined' ? window : {};
    let facts = null;
    try { facts = w.npcWorldBubbles?.viewFacts?.(npcId) || null; } catch (e) { return true; }
    if (!facts || !facts.hasSprite) return true;
    const here = w.currentPlayerRoom;
    if (!here) return false;
    if (here !== presenceRoom) return true;
    if (facts.onCamera !== true) return false;
    const d = NPCManager._npcPlayerDistance(npcId);
    return !Number.isFinite(d) || d <= NPCManager.DOOR_HEARING_FAR;
  }

  /**
   * True when a presence bark must wait: the speaker cannot be seen and heard, or an earlier
   * member of the same exchange dispatch is still waiting for earshot. A remainder of an
   * exchange the player has started hearing skips the camera/distance gate (as #301).
   */
  _earshotHolds(npcId, presenceRoom, eventPattern, life) {
    if (!presenceRoom) return false;
    if (this._earlierExchangeWaiting(life)) return true;
    if (NPCManager._presenceHeard(npcId, presenceRoom)) return false;
    return !this._exchangeRemainderHeard(eventPattern, life);
  }

  /** Earlier member of this dispatch's exchange still waiting for earshot (same _roomEnteredSeq, strictly lower barkDelay). */
  _earlierExchangeWaiting(life) {
    const seq = life?.roomEnteredSeq;
    if (seq == null || !life?.eventKey) return false;
    const members = this._exchangeBySeq.get(seq)?.members;
    if (!members || !members.has(life.eventKey)) return false;
    const rec = this._earshotWaitBySeq.get(seq);
    if (!rec || rec.size === 0) return false;
    const myDelay = Number(life.barkDelay) || 0;
    const myKey = life.eventKey;
    const now = Date.now();
    for (const [key, info] of rec) {
      if (key === myKey) continue;
      if (!members.has(key)) continue;
      if (!(info.barkDelay < myDelay)) continue;
      if (info.shownAt == null) return true;
      const gap = Math.max(NPCManager.EARSHOT_STAGGER_TAIL_MS, myDelay - info.barkDelay);
      if (now < info.shownAt + gap) return true;
    }
    return false;
  }

  _markEarshotWait(life) {
    const seq = life?.roomEnteredSeq;
    if (seq == null || !life?.eventKey) return;
    const members = this._exchangeBySeq.get(seq)?.members;
    if (!members || !members.has(life.eventKey)) return;
    let rec = this._earshotWaitBySeq.get(seq);
    if (!rec) { rec = new Map(); this._earshotWaitBySeq.set(seq, rec); }
    rec.set(life.eventKey, { barkDelay: Number(life.barkDelay) || 0, shownAt: null });
    for (const k of this._earshotWaitBySeq.keys()) if (k < seq - 8) this._earshotWaitBySeq.delete(k);
  }

  _clearEarshotWait(life) {
    const seq = life?.roomEnteredSeq;
    if (seq == null || !life?.eventKey) return;
    const rec = this._earshotWaitBySeq.get(seq);
    if (!rec) return;
    rec.delete(life.eventKey);
    if (rec.size === 0) this._earshotWaitBySeq.delete(seq);
  }

  /** Keep the wait record after a show so a later exchange member can keep the authored stagger. */
  _markEarshotShown(life) {
    const seq = life?.roomEnteredSeq;
    if (seq == null || !life?.eventKey) return;
    const rec = this._earshotWaitBySeq.get(seq);
    const info = rec?.get(life.eventKey);
    if (info) info.shownAt = Date.now();
  }

  /**
   * Person room_entered bark that began as a presence fire, whose speaker is no longer in the
   * named room (walkOut, patrol; hidden is handled separately). Drop, never toast, never owe
   * for that fire. A person already in another room is not a presence fire: they keep the
   * off-room toast (#301, README).
   */
  _presenceSpeakerGone(npcId, npc, eventPattern, config, reaction, life, presenceRoom = null) {
    if (!(presenceRoom || life?.presence)) return false;
    if (npc?.npcType !== 'person' || config?.barkOffRoom) return false;
    if (typeof eventPattern !== 'string' || !eventPattern.startsWith('room_entered:')) return false;
    const room = eventPattern.slice('room_entered:'.length);
    if (!room) return false;
    const w = typeof window !== 'undefined' ? window : {};
    const npcRoom = w.npcBehaviorManager?.getBehavior?.(npcId)?.roomId ?? npc?.roomId ?? this.getNPC(npcId)?.roomId ?? null;
    // Unknown room (most unit rigs): not a leave. Only a known other room drops the line.
    if (npcRoom == null || npcRoom === room) return false;
    console.log(`⏭️ Presence bark of ${eventPattern} for ${npcId} dropped: NPC left ${room}`);
    reaction?.settle('lapse');
    (life?.onGone || life?.onDropped)?.();
    this._clearEarshotWait(life);
    return true;
  }

  /** Drop a live earshot wait for this mapping without changing the count: a newer fire owns it. */
  _replaceEarshotWait(eventKey) {
    const live = eventKey ? this._earshotLiveByKey.get(eventKey) : null;
    if (!live) return;
    const pending = this._delayedMappings.get(live.npcId);
    const lives = this._delayedBarkLives.get(live.npcId);
    if (pending?.has(live.timerKey)) {
      clearTimeout(pending.get(live.timerKey));
      pending.delete(live.timerKey);
    }
    lives?.delete(live.timerKey);
    live.life?.onSuperseded?.();
    this._clearEarshotWait(live.life);
    this._earshotLiveByKey.delete(eventKey);
  }

  /**
   * A presence bark whose speaker is in the player's room but off camera or beyond earshot waits here,
   * unshown and unspent, until the player can see and hear them; then show() runs. Polled every
   * EARSHOT_POLL_MS. Dropped (life.onDropped: count back, or owed for a mixed mapping) when the player
   * leaves (_presenceLapsed), the NPC leaves the room, is hidden or knocked out, the condition stops
   * holding, or OWED_BARK_MAX_MS passes. Never a toast. The timer lives in _delayedMappings and its
   * life in _delayedBarkLives, so _cancelDelayedMappings gives the count back too.
   */
  _awaitEarshot(npcId, presenceRoom, eventPattern, life, stillValid, show) {
    if (life?.eventKey) this._replaceEarshotWait(life.eventKey);
    const since = Date.now();
    if (!this._delayedMappings.has(npcId)) this._delayedMappings.set(npcId, new Map());
    const pending = this._delayedMappings.get(npcId);
    if (!this._delayedBarkLives.has(npcId)) this._delayedBarkLives.set(npcId, new Map());
    const lives = this._delayedBarkLives.get(npcId);
    const key = `earshot:${++this._earshotSeq}`;
    this._markEarshotWait(life);
    if (life?.eventKey) this._earshotLiveByKey.set(life.eventKey, { npcId, timerKey: key, life });
    console.log(`👂 Presence bark of ${eventPattern} for ${npcId} waits: the player cannot see or hear them yet`);
    const forget = () => { if (life?.eventKey && this._earshotLiveByKey.get(life.eventKey)?.timerKey === key) this._earshotLiveByKey.delete(life.eventKey); };
    const drop = (why, gone = false) => {
      console.log(`⏭️ Presence bark of ${eventPattern} for ${npcId} dropped: ${why}`);
      this._clearEarshotWait(life);
      forget();
      if (gone) (life?.onGone || life?.onDropped)?.();
      else life?.onDropped?.();
    };
    const arm = () => { pending.set(key, setTimeout(tick, NPCManager.EARSHOT_POLL_MS)); if (life) lives.set(key, life); };
    const tick = () => {
      pending.delete(key); lives.delete(key);
      if (this.barkSystem?.silenced) { this._clearEarshotWait(life); forget(); return; }   // mission over: neither shown nor released
      if (this._presenceLapsed(npcId, presenceRoom, eventPattern, null, life)) { forget(); return; }   // left the room: dropped there
      const npc = this.getNPC(npcId);
      const npcRoom = window.npcBehaviorManager?.getBehavior?.(npcId)?.roomId ?? npc?.roomId ?? null;
      if (!npc || (npcRoom != null && npcRoom !== presenceRoom)) return drop(`NPC left ${presenceRoom}`, true);
      if (npc.isVisible === false) return drop('NPC hidden', true);
      if (window.npcHostileSystem?.isNPCKO?.(npcId)) return drop('NPC knocked out', true);
      let valid = true;
      try { valid = typeof stillValid !== 'function' || stillValid() !== false; } catch (e) { valid = true; }   // a throw keeps it, as the bark system does
      if (!valid) return drop('condition no longer holds');
      if (Date.now() - since > NPCManager.OWED_BARK_MAX_MS) return drop('the player never came within earshot');
      if (!this._earshotHolds(npcId, presenceRoom, eventPattern, life)) { this._markEarshotShown(life); forget(); show(); return; }
      arm();
    };
    arm();
  }

  /** The payload hooks npc-barks.js _renderBark uses to hand a presence bark back when the player walked off while it was queued or held. {} for any other bark. */
  _earshotHooks(npcId, presenceRoom, eventPattern, life) {
    if (!presenceRoom) return {};
    return {
      outOfEarshot: () => this._earshotHolds(npcId, presenceRoom, eventPattern, life),
      onOutOfEarshot: (payload) => this._awaitEarshot(npcId, presenceRoom, eventPattern, life, payload.stillValid,
        () => { payload._earshotResume = true; this.barkSystem?.showBark(payload); })
    };
  }

  /**
   * Stamp one sequence number on a room_entered dispatch. delayMs re-entry keeps the original
   * eventData, so every mapping that fires from that emit shares the number.
   */
  _stampRoomEnteredDispatch(eventPattern, eventData) {
    if (typeof eventPattern !== 'string' || !eventPattern.startsWith('room_entered:')) return;
    if (!eventData || typeof eventData !== 'object') return;
    if (eventData._roomEnteredSeq == null) eventData._roomEnteredSeq = ++this._roomEnteredSeq;
  }

  /**
   * Record a bark-only presence bark that actually fired on this dispatch. Condition failures
   * never reach here, so they are not grouped.
   */
  _noteExchangeMember(eventData, room, npcId, eventPattern, config) {
    const seq = eventData?._roomEnteredSeq;
    if (seq == null || !room || !(Number(config?.barkDelay) > 0)) return;
    if (!NPCManager.isBarkOnly(config)) return;
    let rec = this._exchangeBySeq.get(seq);
    if (!rec) {
      rec = { room, members: new Map() };
      this._exchangeBySeq.set(seq, rec);
      for (const k of this._exchangeBySeq.keys()) if (k < seq - 8) this._exchangeBySeq.delete(k);
    }
    const eventKey = `${npcId}:${eventPattern}:${config.handlerIndex}`;
    rec.members.set(eventKey, { npcId, barkDelay: Number(config.barkDelay), shown: false, eventKey });
  }

  _markExchangeShown(seq, eventKey) {
    const member = seq != null ? this._exchangeBySeq.get(seq)?.members.get(eventKey) : null;
    if (member) member.shown = true;
  }

  /**
   * True when this line is the remainder of a staggered room-entry exchange from the same
   * dispatch, and a sibling of that dispatch has already been shown. Grouping needs all of:
   * (a) the same dispatch sequence; (b) every member NPC still in the room the event names;
   * (c) more than one distinct barkDelay. Heard does not carry over from an earlier visit.
   */
  _exchangeRemainderHeard(eventPattern, life) {
    if (typeof eventPattern !== 'string' || !eventPattern.startsWith('room_entered:')) return false;
    const seq = life?.roomEnteredSeq;
    if (seq == null) return false;
    const rec = this._exchangeBySeq.get(seq);
    if (!rec) return false;
    const room = eventPattern.slice('room_entered:'.length);
    const w = typeof window !== 'undefined' ? window : {};
    const members = [...rec.members.values()].filter(m => {
      const npcRoom = w.npcBehaviorManager?.getBehavior?.(m.npcId)?.roomId ?? this.getNPC(m.npcId)?.roomId ?? null;
      return npcRoom === room;
    });
    const delays = new Set(members.map(m => m.barkDelay));
    if (members.length < 2 || delays.size < 2) return false;
    return members.some(m => m.shown);
  }

  /**
   * Show the mapping's bark: text given directly, or the text of an ink knot. `life` (_barkLife) carries
   * the once-only commit and release; null for a held state-only run and for no bark.
   */
  _speakMappingBark(npcId, npc, eventPattern, config, eventData, reaction, life, presenceRoom = null) {
    // P139: a delayed bark that waited out a minigame joins the bark system's paced line. Only the parked
    // mapping's own bark (same NPC, same mapping), so a bark its setGlobal sets off elsewhere is not paced.
    const run = this._afterMinigameRun;
    const paced = run && run.npcId === npcId && run.config === config
      ? { afterMinigame: true, ...(config.applyOnShow === true ? { applyOnShow: true } : {}) } : null;
    if (presenceRoom && life) {
      life.presence = presenceRoom;
      this._replaceEarshotWait(life.eventKey);   // a fresh fire of a repeating mapping supersedes its old wait
    }
    if (presenceRoom) this._noteExchangeMember(eventData, presenceRoom, npcId, eventPattern, config);
    // If bark text is provided, show it directly
    if (this.barkSystem && (config.bark || config.message)) {
      const barkText = config.bark || config.message;
      // A delayed bark is not an answer in view: the sender keeps its own notification
      const delayed = Number(config.barkDelay) > 0;
      const hasText = typeof barkText === 'string' && barkText.trim() !== '';
      const answered = (!delayed && hasText && !this._speakerDown(npcId, npc, eventPattern, eventData, config))
        ? this._markAnsweredInView(npcId, eventData) : null;

      const fireBark = (stillValid) => {
        if (this._barkSpeakerKO(npcId, npc, eventPattern, eventData, config, reaction, life)) return;
        if (this._barkOutOfRoom(npcId, npc, config, eventPattern, reaction, life)) return;
        if (this._presenceLapsed(npcId, presenceRoom, eventPattern, reaction, life)) return;
        if (this._presenceSpeakerGone(npcId, npc, eventPattern, config, reaction, life, presenceRoom)) return;
        // Same room, but the player cannot see or hear the speaker (off camera or beyond chatter's far radius):
        // wait, unshown and unspent, rather than toast from nowhere (MI1, m08 analyst). The due-reaction token is
        // let go: the end question must not wait on a line that may never come.
        if (this._earshotHolds(npcId, presenceRoom, eventPattern, life)) {
          reaction?.settle('lapse');
          reaction = null;
          this._awaitEarshot(npcId, presenceRoom, eventPattern, life, stillValid, () => fireBark(stillValid));
          return;
        }
        // B1: a due-reaction token rides on the bark; showBark claims it (a lapsed _delayBark settles it)
        if (!reaction?.settled) reaction?.claim();
        this._flushRingHeld(npcId);
        // Add bark message to conversation history (marked as bark)
        this.addMessage(npcId, 'npc', barkText, {
          eventPattern,
          knot: config.knot,
          isBark: true  // Flag this as a bark, not full conversation
        });

        console.log(`💬 Showing bark with direct message: ${barkText}`);

        this.barkSystem.showBark({
          npcId: npc.id,
          npcName: npc.displayName,
          message: barkText,
          avatar: npc.avatar,
          inkStoryPath: npc.storyPath,
          startKnot: config.knot || null,   // none: a click reopens the thread (npc-barks.js)
          phoneId: npc.phoneId,
          useTTS: npc.npcType === 'person' && !!npc.voice,
          stillValid: this._validUnlessDown(npcId, npc, eventPattern, eventData, config, stillValid),
          eventPattern,
          followUp: answered?.followUp || null,
          dueReaction: reaction || undefined,
          // Opt-in per mapping: a warning the player must see while a minigame is open (the owner
          // coming back), shown over it instead of held until it closes. Absent: held, as ever.
          ...(config.overMinigame === true ? { overMinigame: true } : {}),
          ...this._earshotHooks(npcId, presenceRoom, eventPattern, life),
          ...(paced || {}),
          // Once-only: spent when shown, given back when dropped unheard (npc-barks.js _takeLifecycle)
          ...(life ? { onShown: life.onShown, onDropped: life.onDropped } : {})
        });
      };

      this._delayBark(npcId, config.barkDelay, fireBark, this._barkStillValid(npcId, config, eventData, life?.ownWrites), reaction, life);
    }
    // Otherwise, if we have a knot, load the Ink story and get the text
    else if (this.barkSystem && config.knot && npc.storyPath) {
      console.log(`📖 Loading Ink story from knot: ${config.knot}`);

      // Load the Ink story and navigate to the knot. The event is marked answered only once the
      // knot has given text, and only while this call has not yet returned (story already
      // loaded): marked any later, the sender has already shown its own notification (R2 m4).
      // A delayed bark never marks it (with no delay _delayBark shows at once, in time).
      const stillValid = this._barkStillValid(npcId, config, eventData, life?.ownWrites);
      let inTime = true;
      const onText = Number(config.barkDelay) > 0
        ? null
        : () => (inTime ? this._markAnsweredInView(npcId, eventData) : null);
      this._delayBark(npcId, config.barkDelay,
        (valid) => {
          if (this._barkSpeakerKO(npcId, npc, eventPattern, eventData, config, reaction, life)) return;
          if (this._presenceLapsed(npcId, presenceRoom, eventPattern, reaction, life)) return;
          if (this._presenceSpeakerGone(npcId, npc, eventPattern, config, reaction, life, presenceRoom)) return;
          const go = () => this._showBarkFromKnot(npcId, npc, config.knot, eventPattern,
            this._validUnlessDown(npcId, npc, eventPattern, eventData, config, valid), onText, reaction, life,
            { ...this._earshotHooks(npcId, presenceRoom, eventPattern, life), ...(paced || {}) });
          // Same earshot wait as the text path; the knot's ink runs only when the line can be heard
          if (this._earshotHolds(npcId, presenceRoom, eventPattern, life)) {
            reaction?.settle('lapse');
            reaction = null;
            this._awaitEarshot(npcId, presenceRoom, eventPattern, life, valid, go);
            return;
          }
          go();
        }, stillValid, reaction, life);
      inTime = false;
    }
  }

  /**
   * The conversation an event mapping opens (person-chat, video-call or phone-chat), queued for
   * the scripted-conversation line. Returns true when the mapping was handled here (the caller
   * stops), false when it falls through to the bark. Also the entry for a reload: a conversation
   * held by a fight is re-derived from its mapping by resumeHeldConversations, with ctx.resumed.
   */
  _openMappingConversation(npcId, npc, eventPattern, config, eventData, ctx) {
    const { ownKOEvent, wasHostile, ownWrites, isRing, ringSetGlobalRestore, persistOnClose, eventKey, heldAsCall, knotMove } = ctx;
    // A challenge dropped by a fight never happened: give back the trigger count the event took, so
    // an onceOnly or maxTriggers mapping can fire on a later or re-armed sighting (R2 m2). Only the
    // trigger count is given back, not the mapping's setGlobal: a challenge mapping must not latch
    // itself in setGlobal and read that latch in its condition, or it would not fire again.
    const undoTrigger = () => {
      const t = this.triggeredEvents.get(eventKey);
      if (!t || !(t.count > 0)) return;
      t.count--;
      t.lastTime = ctx.prevLastTime || 0;
    };
    // A knocked-out NPC can't hold a conversation or play a cutscene. The rest of
    // the handler (setGlobal, completeTask, timed messages, ...) has already run
    // above, so missions that rely on KO handlers keep working. The NPC's own KO
    // event is exempt: m01 Derek and m05 Torres open their KO scene from it.
    // What a conversation held by a fight carries (_deferForCombat): the re-check at open, and the
    // exemption for the NPC's own knock-out scene
    // Hidden state when the chat is queued (see _heldMappingStillValid)
    const wasHidden = this.isHiddenByMapping?.(npcId) === true;
    const heldCtx = {
      combatExempt: ownKOEvent,
      // Names the mapping, so a reload can rebuild this conversation (saveHeldConversations)
      // `at` is when it was first held: a record this old after a reload is dropped (R2 m3)
      heldKey: isRing ? null : { npcId, eventPattern, handlerIndex: config.handlerIndex, at: ctx.heldAt || Date.now(), once: !!config.once },
      undoTrigger,
      recheck: () => this._heldMappingStillValid(npcId, eventPattern, config, eventData,
        { ownKO: ownKOEvent, wasHostile, wasHidden, ownWrites, skipCondition: ctx.resumed === true }),
      // A knocked-out NPC can't play a scene: read at the event and again at every start, as the
      // knock-out can come during the start delay or the wait in the queue (m10 guard)
      npcDown: () => {
        if (npc.npcType !== 'person' || ownKOEvent) return false;
        if (config.conversationMode !== 'person-chat' && config.conversationMode !== 'video-call') return false;
        try { return !!window.npcHostileSystem?.isNPCKO?.(npcId); } catch (e) { return false; }
      }
    };
    if (heldCtx.npcDown()) {
      console.log(`💤 ${npcId} is knocked out - skipping ${config.conversationMode} for ${eventPattern}`);
      if (ctx.sceneResume) this._sceneResumeReleased(npcId, 'its NPC is knocked out');
      return true;
    }

    // Check if this event should trigger a full person-chat conversation
    // instead of just a bark (indicated by conversationMode: 'person-chat')
    if (config.conversationMode === 'person-chat' && npc.npcType === 'person') {
      console.log(`👤 Handling person-chat for event on NPC ${npcId}`);
      // waitUntilIdle (opt-in): held while the player is busy, never closing or jumping what they have open
      if (config.waitUntilIdle && this._idleChatHold(npcId, npc, eventPattern, config, eventData, ctx, heldCtx)) return true;
      
      // CHECK: Is a conversation already active with this NPC?
      const currentConvNPCId = window.currentConversationNPCId;
      const activeMinigame = window.MinigameFramework?.currentMinigame;
      const isPersonChatActive = activeMinigame?.constructor?.name === 'PersonChatMinigame';
      const isConversationActive = currentConvNPCId === npcId;
      
      console.log(`🔍 Event jump check:`, {
        targetNpcId: npcId,
        currentConvNPCId: currentConvNPCId,
        isConversationActive: isConversationActive,
        activeMinigame: activeMinigame?.constructor?.name || 'none',
        isPersonChatActive: isPersonChatActive,
        hasJumpToKnot: typeof activeMinigame?.jumpToKnot === 'function'
      });
      
      // A resumed closing scene never jumps to its opener's knot: that would throw its rest away
      if (isConversationActive && isPersonChatActive && !config.resumeAtRest) {
        // JUMP TO KNOT in the active conversation instead of starting a new one
        console.log(`⚡ Active conversation detected with ${npcId}, attempting jump to knot: ${config.knot}`);
        
        if (typeof activeMinigame.jumpToKnot === 'function') {
          try {
            const jumpSuccess = activeMinigame.jumpToKnot(config.knot);
            if (jumpSuccess) {
              persistOnClose();
              window.endingCheck?.noteMappingChatOpened?.(npcId, config, { eventAt: ctx.eventAt });   // the final debrief may begin here
              console.log(`✅ Successfully jumped to knot ${config.knot} in active conversation`);
              return true;  // Success - exit early
            } else {
              console.warn(`⚠️ Failed to jump to knot, falling back to new conversation`);
            }
          } catch (error) {
            console.error(`❌ Error during jumpToKnot: ${error.message}`);
          }
        } else {
          console.warn(`⚠️ jumpToKnot method not available on minigame`);
        }
      } else {
        console.log(`ℹ️ Not jumping: isConversationActive=${isConversationActive}, isPersonChatActive=${isPersonChatActive}`);
      }
      
      // Not in an active conversation OR jump failed - start a new person-chat minigame
      console.log(`👤 Starting new person-chat conversation for NPC ${npcId}`);

      // Start the person-chat minigame after a brief delay for cleanup. On its own it
      // closes any running minigame (like lockpicking) first; behind another scripted
      // conversation it waits its turn (_queueScriptedConversation).
      if (window.MinigameFramework) {
        // Capture NPC's home position now so it can be restored after the conversation.
        // Only needed when navigateToPlayer is set (NPC-initiated event cutscenes).
        let capturedHome = null;
        if (config.navigateToPlayer && window.npcBehaviorManager) {
          const behavior = window.npcBehaviorManager.getBehavior(npcId);
          capturedHome = behavior?.homePosition ? { ...behavior.homePosition } : null;
        }

        const knotToUse = config.targetKnot || config.knot || npc.currentKnot;
        console.log(`⏳ Waiting 500ms before starting person-chat cutscene for ${npcId}`);
        // An auto-challenge is an NPC NOTICING the player (an LOS / line-of-sight event:
        // `player_in_view*`, `lockpick_used_in_view`, any `*_in_view`), not a story beat
        // the player walked into. Those should never open over, or just after, a minigame
        // the player is in — a stale "can I help you?" that steals input (the lab's Len on
        // the walk back). They are dropped if the player is busy when they would open: the
        // NPC re-challenges on the next sighting. Scripted story conversations keep deferring
        // (queued, never lost — m10 R3 / F25).
        // A fight drops a `player_spotted` challenge too, but outside a fight it queues as before
        // (dropping it there would need a re-arm that loops while the player stays busy).
        const dropIfBusy = /_in_view/.test(eventPattern);
        const dropInFight = dropIfBusy || /^player_spotted/.test(eventPattern);
        // A dropped scene never happened: the NPC's next talk must not enter its knot (m3)
        // Unless the player's own chat with this NPC is open: it entered the set knot during the
        // start delay (lastEnteredKnot is that knot), so putting `from` back would make the next
        // reopen re-enter the old knot (R2 m1)
        const onKnotDrop = () => {
          // Only a chat that really entered the set knot (lastEnteredKnot), or one still loading that
          // will enter it (person-chat `conversation` is null until loaded), keeps it. A container /
          // device minigame tied to this NPC, or a resumed finished one-shot chat, entered nothing.
          const open = window.MinigameFramework?.currentMinigame;
          if (open?.npcId === npc.id) {
              const loadingChat = 'conversation' in open && !open.conversation;
              if (loadingChat || (knotMove && npc.lastEnteredKnot === knotMove.set)) return;
          }
          if (knotMove && npc.currentKnot === knotMove.set) npc.currentKnot = knotMove.from;
        };
        // A resumed closing scene that never opens ends the backstop hold on every drop path
        const onDrop = ctx.sceneResume
          ? () => { onKnotDrop(); this._sceneResumeReleased(npcId, 'its chat was dropped'); }
          : onKnotDrop;
        this._queueScriptedConversation({
          npcId: npc.id,
          label: eventPattern,
          knot: knotToUse,   // matched with npcId, scene and label to drop a duplicate (_duplicateScriptedConversation)
          sceneType: 'person-chat',
          dropIfBusy,
          dropInFight,
          onDrop,
          sceneResume: ctx.sceneResume === true,   // read by the duplicate drop (_queueScriptedConversation)
          ...heldCtx,
          // recheckAtOpen (opt-in): read again when the chat would open, at every start and retry.
          // waitUntilIdle: the same re-check, but a drop keeps the trigger spent (onceOnly stays once)
          dropIf: config.recheckAtOpen === true
            ? () => this._recheckAtOpenDrops(npcId, eventPattern, eventData, heldCtx, onDrop)
            : (config.waitUntilIdle ? () => this._idleChatStale(npcId, eventPattern, heldCtx) : null),
          startDelayMs: NPCManager.SCRIPTED_CALL_START_MS,
          beforeOpen: () => {
            console.log(`✅ Starting person-chat minigame for ${npcId}`);
            // Store home on NPC object so the #return_home Ink tag can access it.
            if (capturedHome) {
              npc._capturedHome = capturedHome;
            }
          },
          params: () => ({
            npcId: npc.id,
            // resumeAtRest (resumeForcedScene): no knot, so the chat resumes the rest the server saved
            startKnot: config.resumeAtRest ? null : knotToUse,
            background: config.background || null,
            scenario: window.gameScenario,
            disableClose: config.disableClose || false
          }),
          onStart: (started) => {
            persistOnClose();
            window.endingCheck?.noteMappingChatOpened?.(npcId, config, { eventAt: ctx.eventAt });   // the final debrief may begin here
            this._sceneRecordOnStart(npcId, npc, eventPattern, config, ctx, started);
            console.log(`[NPCManager] Event '${eventPattern}' triggered for NPC '${npcId}' → person-chat conversation`);

            // When the conversation closes, if the NPC is far from the player (they couldn't
            // have plausibly walked over in time), teleport them adjacent to the player first,
            // then walk them home — giving the visual impression of them leaving after the chat.
            // Skip this if #return_home already fired mid-conversation (npc._capturedHome cleared).
            if (config.navigateToPlayer && capturedHome && window.npcBehaviorManager) {
              const onConvClosed = () => {
                window.eventDispatcher?.off(`conversation_closed:${npcId}`, onConvClosed);
                delete npc._capturedHome;

                const behavior = window.npcBehaviorManager.getBehavior(npcId);
                if (!behavior?.sprite) return;

                const player = window.player;
                const playerX = player?.body?.center?.x ?? player?.x;
                const playerY = player?.body?.center?.y ?? player?.y;
                if (playerX === undefined) return;

                const npcX = behavior.sprite.x;
                const npcY = behavior.sprite.y;
                const dist = Math.sqrt((npcX - playerX) ** 2 + (npcY - playerY) ** 2);

                // If NPC is more than ~6 tiles away, teleport adjacent to player first
                // so it looks like they came over to talk before walking home.
                if (dist > 192) {
                  console.log(`🪄 ${npcId} too far (${Math.round(dist)}px) — teleporting near player before walk-home`);
                  behavior.sprite.setPosition(playerX + 48, playerY);
                  if (behavior.sprite.body) behavior.sprite.body.reset(playerX + 48, playerY);
                }

                // Walk home.
                setTimeout(() => {
                  window.npcBehaviorManager.goToAndStay(npcId, capturedHome.x, capturedHome.y, 80);
                }, 300);
              };
              window.eventDispatcher?.on(`conversation_closed:${npcId}`, onConvClosed);
            }
          }
        });

        return true;  // Exit early - person-chat will start after delay
      } else {
        console.warn(`⚠️ MinigameFramework not available for person-chat`);
        if (ctx.sceneResume) this._sceneResumeReleased(npcId, 'no minigame framework');
      }
    }
    // Check if this event should auto-open a person-chat VIDEO CALL.
    // Works for any npcType (a "phone" NPC like Ghost can appear on a video call), because the
    // person-chat portrait renders off spriteTalk/spriteSheet rather than the NPC's world sprite.
    if (config.conversationMode === 'video-call') {
      if (window.MinigameFramework) {
        const knotToUse = config.targetKnot || config.knot || npc.currentKnot;

        // skipIfGlobal already set at the event: no call, and the open minigame is left
        // alone (the queue below would close it first). Same check as a timedConversation.
        if (config.skipIfGlobal && this._skipGlobalSet(config.skipIfGlobal)) {
          console.log(`📵 video call for ${npcId} (${eventPattern}) skipped: ${config.skipIfGlobal} is set`);
          return true;
        }

        // Closes whatever is open and opens 500 ms later, or waits behind another
        // scripted conversation (_queueScriptedConversation). interrupt: it also closes
        // a minigame the player opens during those 500 ms.
        this._queueScriptedConversation({
          npcId: npc.id,
          label: eventPattern,
          knot: knotToUse,   // matched with npcId, scene and label to drop a duplicate (_duplicateScriptedConversation)
          sceneType: 'person-chat',
          startDelayMs: NPCManager.SCRIPTED_CALL_START_MS,
          ...heldCtx,
          interrupt: config.interrupt === true,
          // skipIfGlobal: a call that waited (behind an open minigame or another call) is
          // dropped if the global became set meanwhile (m02 P9). dropIf, not beforeOpen: it is read
          // again at a retry after a refused start.
          dropIf: () => {
            if (config.skipIfGlobal && this._skipGlobalSet(config.skipIfGlobal)) {
              console.log(`📵 video call for ${npcId} (${eventPattern}) dropped at open: ${config.skipIfGlobal} is set`);
              return true;
            }
            return false;
          },
          params: () => ({
            npcId: npc.id,
            startKnot: knotToUse,
            background: config.background || null,
            scenario: window.gameScenario,
            disableClose: config.disableClose || false,
            videoCall: true,
            videoLabel: config.videoLabel || null,          // ENG-07: label on the video-call bar
            participantTag: config.participantTag || null   // ENG-07: participant tag (e.g. External)
          }),
          onStart: () => {
            persistOnClose();
            window.endingCheck?.noteMappingChatOpened?.(npcId, config, { eventAt: ctx.eventAt });   // the final debrief may begin here
            console.log(`[NPCManager] Event '${eventPattern}' triggered for NPC '${npcId}' → person-chat VIDEO CALL`);
          }
        });

        return true;
      } else {
        console.warn(`⚠️ MinigameFramework not available for video-call`);
      }
    }
    // Check if this event should auto-open a phone-chat conversation
    if (config.conversationMode === 'phone-chat' && npc.npcType === 'phone') {
      if (window.MinigameFramework) {
        const knotToUse = config.targetKnot || config.knot || npc.currentKnot;

        if (isRing) {
          // A ringing call: the ringer's table decides when it rings, queues or replaces it.
          // dropped / refused are handled (trigger already persisted); nothing falls through to
          // _queueScriptedPhoneCall (A2a_NOTES, A2b contract).
          const outcome = window.phoneRinger.offer({
            npcId: npc.id,
            knot: knotToUse,
            // A voiced call held by a fight rings with the mapping's condition as its ringWhile (R2-M1),
            // so a condition that turned false during the fight drops it quietly; an unforced one
            // rings until answered, as the direct call it replaces never timed out to a missed call.
            // A forced one stays forced (disableClose below) and answers itself; its condition is read
            // once, as it leaves the hold queue to ring (recheckOnStart), and is exempt after that.
            ring: heldAsCall
              ? { ringWhile: this._heldCallRingWhile(config), ...(config.disableClose ? {} : { untilAnswered: true }) }
              : (config.ring || true),
            recheckOnStart: !!(heldAsCall && config.disableClose),
            disableClose: config.disableClose || false,
            // A onceOnly call is never replaced by a later call from the contact; that one queues (row 4)
            // (maxTriggers: 1 counts the same: its one trigger is persisted, so a lost call may never come round;
            // a higher cap comes round again, so it stays repeatable)
            once: !!(config.onceOnly || config.once || config.maxTriggers === 1),
            resume: config.resume === true,
            callLabel: config.callLabel || null,
            // A mapping-level opt-out ("none") for a call ended early; ring.onHangUp wins when set
            onHangUp: config.onHangUp,
            // The opt-in `ring.ringWhile` (normalised in the ringer adapter) is re-checked while the
            // call is queued or ringing. The mapping's trigger `condition` is NOT re-checked (M1 R4):
            // a trigger-time guard never silently drops a call. The exception is a call held by a
            // fight (heldAsCall above), which has waited long enough for its condition to go stale.
            // R1 m2: the pre-offer values of the mapping's own setGlobal keys. A quiet ringWhile drop
            // puts them back, so a dropped ring leaves its latch where a twin can still ring.
            ringSetGlobalRestore
          });
          console.log(`[NPCManager] Event '${eventPattern}' for NPC '${npcId}' → ring offer: ${outcome}`);
          return true;
        }

        // The params are built when the call opens: a call queued behind another reads
        // the NPC's saved story (resume) as it is by then
        this._queueScriptedPhoneCall({
          npcId: npc.id,
          eventPattern,
          knot: knotToUse,
          ...heldCtx,
          params: () => ({
            npcId: npc.id,
            phoneId: npc.phoneId || 'player_phone',
            // resume: a re-ring of an unfinished call. No knot, so phone-chat restores the
            // saved story and shows the choice the player left unanswered. With no saved
            // story yet it falls back to the knot, as a first ring.
            startKnot: (config.resume && npc.storyState) ? null : knotToUse,
            // falls back to this knot when the saved story is parked on a finished call's end
            ...((config.resume && npc.storyState) ? { resume: true, resumeKnot: knotToUse } : {}),
            title: (npc.shownName && this.contactShownName(npc)) || npc.displayName || 'Phone',
            theme: npc.phoneTheme,
            disableClose: config.disableClose || false,
            voiced: config.voiced === true,
            callLabel: config.callLabel || null
          }),
          onStart: () => {
            persistOnClose();
            console.log(`[NPCManager] Event '${eventPattern}' triggered for NPC '${npcId}' → phone-chat conversation`);
          }
        });

        return true;
      } else {
        console.warn(`⚠️ MinigameFramework not available for phone-chat`);
      }
    }
    return false;
  }

  // Load Ink story, navigate to knot, and show the text as a bark
  async _showBarkFromKnot(npcId, npc, knotName, eventPattern, stillValid, onText = null, reaction = null, life = null, earshot = null) {
    reaction?.claim();   // before the first await, so an uncached story load leaves it claimed (B1)
    try {
      // OPTIMIZATION: Fetch story from cache (ours or the room loader's: R4 n3) or network
      let storyJson = this._storyFromLoader(npc.storyPath);
      if (!storyJson) {
        // Use Rails API endpoint instead of direct file fetch
        const gameId = window.breakEscapeConfig?.gameId;
        const endpoint = gameId 
          ? `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npcId)}`
          : npc.storyPath;  // Fallback to storyPath if no gameId
        
        const response = await fetch(endpoint);
        if (!response.ok) {
          throw new Error(`Failed to load story: ${response.statusText}`);
        }
        storyJson = await response.json();
        // Cache for future use
        this.storyCache.set(npc.storyPath, storyJson);
      }
      
      // OPTIMIZATION: Reuse cached InkEngine or create new one
      let inkEngine = this.inkEngineCache.get(npcId);
      if (!inkEngine) {
        // No await once the class is loaded (preloaded with the story, R3 n4)
        const InkEngine = InkEngineClass || await loadInkEngineClass();
        inkEngine = new InkEngine(npcId);
        inkEngine.loadStory(storyJson);
        this.inkEngineCache.set(npcId, inkEngine);
      }
      
      // A knot bark has no conversation to sync the scenario globals first, so a knot that
      // branches on one (ca05_react on kit_key_caught) would read the ink default.
      // Same helper as a conversation start: only scenario-declared globals, so an
      // ink-local VAR that shares a name with a gameState key keeps its own value.
      window.npcConversationStateManager?.syncGlobalVariablesToStory(inkEngine.story);

      // Navigate to the knot
      inkEngine.goToKnot(knotName);
      
      // Get the text from the knot. A knot that opens with the player's line ("You: …"
      // or #speaker:player) goes in the thread as the player's, and the bark is the
      // first line after it that is the NPC's (U3).
      // Narration ("Narrator: …", #speaker:narrator) is skipped the same way (never a bark).
      // A scene line ("Background[file]:", person-chat's) is not speech either: skipped, and kept out of the thread.
      const isSceneLine = t => /^Background\s*\[[^\]]+\]\s*(?::.*)?$/i.test(t.trim());
      const leadingLines = r => (r.text ? phoneStepLines(r.text, r.tags).map(l => classifyPhoneLine('npc', l)) : []);
      let result = inkEngine.continue();
      for (let guard = 0; guard < 50 && result.text; guard++) {
        if (isSceneLine(result.text)) { result = inkEngine.continue(); continue; }
        const lines = leadingLines(result);
        if (lines.length === 0 || lines.some(l => l.type === 'npc')) break;
        this._flushRingHeld(npcId);
        lines.forEach(l => this.addMessage(npcId, l.type, l.text.trim(), {
          eventPattern, knot: knotName, isBark: true
        }));
        result = inkEngine.continue();
      }
      
      if (result.text && result.text.trim()) {
        let answered = null;
        try { answered = onText?.(result.text) || null; } catch (e) { answered = null; }

        this._flushRingHeld(npcId);
        // Add to conversation history (marked as bark)
        this.addMessage(npcId, 'npc', result.text, { 
          eventPattern,
          knot: knotName,
          isBark: true  // Flag this as a bark, not full conversation
        });
        
        // Show the bark
        this.barkSystem.showBark({
          npcId: npc.id,
          npcName: npc.displayName,
          message: result.text,
          // The line's ink tags: npc-barks reads its #delivery: note for the clip's key
          tags: result.tags || null,
          avatar: npc.avatar,
          inkStoryPath: npc.storyPath,
          startKnot: knotName,
          phoneId: npc.phoneId,
          useTTS: npc.npcType === 'person' && !!npc.voice,
          stillValid,
          eventPattern,
          followUp: answered?.followUp || null,
          dueReaction: reaction || undefined,
          ...(earshot || {}),
          ...(life ? { onShown: life.onShown, onDropped: life.onDropped } : {})
        });
      } else {
        console.warn(`⚠️ No text found in knot: ${knotName}`);
        reaction?.settle('no text');
        life?.onDropped?.({ keepCooldown: true });
      }
    } catch (error) {
      console.error(`❌ Error loading bark from knot ${knotName}:`, error);
      reaction?.settle('error');
      life?.onDropped?.({ keepCooldown: true });
    }
  }

  // Helper to emit events about an NPC
  emit(npcId, type, payload = {}) {
    const ev = Object.assign({ npcId, type }, payload);
    this.eventDispatcher && this.eventDispatcher.emit(type, ev);
  }

  // Get all NPCs
  getAllNPCs() {
    return Array.from(this.npcs.values());
  }

  /**
   * True when this once-only walkIn/walkOut mapping is a step of a walk chain that ends in a
   * once-only person-chat (a mapping on npc_arrived:<id> or npc_left:<id>) not yet saved. The step
   * is then held back from the save (and the NPC's saved visibility is kept at its value from
   * before the chain) until that chat closes, so a reload replays the walk once.
   */
  _deferWalkChain(npcId, npc, config, eventKey) {
    if (!(config.once || config.maxTriggers) || !(config.walkIn || config.walkOut)) return false;
    const chat = this._normalizeEventMappings(npc?.eventMappings).find((m, i) =>
      (m.onceOnly || m.once) && m.conversationMode === 'person-chat' &&
      (m.eventPattern === `npc_left:${npcId}` || m.eventPattern === `npc_arrived:${npcId}`) &&
      !(this.triggeredEvents.get(`${npcId}:${m.eventPattern}:${i}`)?.persist));
    if (!chat) return false;
    if (!this._walkChains) this._walkChains = new Map();
    let chain = this._walkChains.get(npcId);
    if (!chain) {
      chain = { keys: new Set(), visBefore: this._npcVisibility.has(npcId) ? this._npcVisibility.get(npcId) : undefined };
      this._walkChains.set(npcId, chain);
    }
    chain.keys.add(eventKey);
    return true;
  }

  /** The chat that ends a walk chain has closed: save the held steps. */
  _flushWalkChain(npcId) {
    const chain = this._walkChains?.get(npcId);
    if (!chain) return;
    this._walkChains.delete(npcId);
    for (const key of chain.keys) {
      const t = this.triggeredEvents.get(key);
      if (t) t.persist = true;
    }
    // setNPCVisible skipped the per-room server state while the chain was held: send it now
    window.npcBehaviorManager?.syncNpcVisibility?.(npcId);
  }

  /** True while a walk chain for this NPC is held until its chat closes (see _deferWalkChain). */
  isWalkChainHeld(npcId) {
    return !!this._walkChains?.has(npcId);
  }

  /**
   * Mark a conversation-opening handler for saving once its conversation closes.
   * Registered after the scene has started, so a conversation_closed emitted for
   * an earlier conversation (or the one this event came from) doesn't count.
   */
  _persistTriggerOnClose(npcId, eventKey) {
    if (!this.eventDispatcher) return;
    const eventName = `conversation_closed:${npcId}`;
    const onClosed = () => {
      this.eventDispatcher.off(eventName, onClosed);
      const triggered = this.triggeredEvents.get(eventKey);
      if (triggered) triggered.persist = true;
      this._flushWalkChain(npcId);
    };
    this.eventDispatcher.on(eventName, onClosed);
  }

  /**
   * onceOnly / maxTriggers handlers that have fired, for the server (state-sync.js),
   * keyed like the dedup key: `${npcId}:${eventPattern}:${handlerIndex}`.
   * @returns {Object} { key: count }
   */
  exportTriggeredEvents() {
    const out = {};
    for (const [key, triggered] of this.triggeredEvents) {
      if (!triggered.persist || triggered.noPersist) continue;
      // pendingBarks: fired barks not shown yet (m1); the server never holds a count for a line nobody heard
      const n = triggered.count - (triggered.pendingBarks || 0);
      if (n > 0) out[key] = n;
    }
    return out;
  }

  /**
   * Restore saved handler counts on load (game.js), before any mapping can fire,
   * so a onceOnly cutscene, bark or message doesn't replay after a reload.
   * Keeps the larger count if this session has already fired the handler.
   * @param {Object} saved - { key: count }
   */
  restoreTriggeredEvents(saved) {
    if (!saved || typeof saved !== 'object') return;
    for (const [key, count] of Object.entries(saved)) {
      if (!Number.isInteger(count) || count <= 0) continue;
      const existing = this.triggeredEvents.get(key) || { count: 0, lastTime: 0 };
      existing.count = Math.max(existing.count, count);
      existing.restoredCount = Math.max(existing.restoredCount || 0, count);
      existing.persist = true;
      this.triggeredEvents.set(key, existing);
    }
    console.log(`📋 Restored ${Object.keys(saved).length} fired onceOnly/maxTriggers handler(s)`);
  }

  /**
   * Record an NPC's visibility as set by setVisible (npc-behavior.js setNPCVisible),
   * so it is saved (exportNpcVisibility) and applied when the NPC registers again.
   */
  recordNpcVisibility(npcId, visible, { persistOnly = false } = {}) {
    if (!npcId) return;
    this._npcVisibility.set(npcId, !!visible);
    // persistOnly (a walk-out at its trigger): saved now, but entry.isVisible stays as it
    // is until the NPC is actually hidden, so systems mirroring it keep showing the walker
    if (persistOnly) return;
    const entry = this.npcs.get(npcId);
    if (entry) entry.isVisible = !!visible;
  }

  /**
   * True when a setVisible mapping has hidden this NPC (recorded false, and restored
   * after a reload). An NPC that starts hidden and was never revealed or hidden by a
   * mapping has no record, so this is false for it.
   */
  isHiddenByMapping(npcId) {
    return this._npcVisibility.get(npcId) === false;
  }

  /** { npcId: bool } for the server (state-sync.js). */
  exportNpcVisibility() {
    const out = Object.fromEntries(this._npcVisibility);
    // An NPC mid walk chain (see _deferWalkChain) is saved as it was before the chain began
    for (const [npcId, chain] of this._walkChains || []) {
      if (chain.visBefore === undefined) delete out[npcId]; else out[npcId] = chain.visBefore;
    }
    return out;
  }

  /**
   * Restore saved visibility on load (game.js), before the NPCs register. NPCs
   * registered already get it now; their sprites read entry.isVisible when created.
   * @param {Object} saved - { npcId: bool }
   */
  restoreNpcVisibility(saved) {
    if (!saved || typeof saved !== 'object') return;
    for (const [npcId, visible] of Object.entries(saved)) {
      if (typeof visible !== 'boolean') continue;
      if (this._npcVisibility.has(npcId)) continue;   // this session's change wins
      this._npcVisibility.set(npcId, visible);
      const entry = this.npcs.get(npcId);
      if (entry) entry.isVisible = visible;
    }
    console.log(`👁️ Restored visibility for ${Object.keys(saved).length} NPC(s)`);
  }

  // Check if an event has been triggered for an NPC
  hasTriggered(npcId, eventPattern) {
    // Keys are now per-handler (`${npcId}:${eventPattern}:${handlerIndex}`); this
    // keeps the original meaning — "did anything on this (npc, pattern) pair fire?" —
    // by matching any handler's key for that pair.
    const prefix = `${npcId}:${eventPattern}:`;
    for (const [key, triggered] of this.triggeredEvents) {
      if (key.startsWith(prefix) && triggered.count > 0) return true;
    }
    return false;
  }

  // Schedule a timed message to be delivered after a delay
  // opts: { npcId, text, triggerTime (ms from game start) OR delay (ms from game start too, unless waitForEvent is set), phoneId, waitForEvent }
  // waitForEvent: Optional event name to wait for before delivering message (e.g., 'conversation_closed:briefing_cutscene')
  //               When set, the delay is applied AFTER the event fires, not from game start
  scheduleTimedMessage(opts) {
    const { id, npcId, text, triggerTime, delay, phoneId, targetKnot, waitForEvent, skipIfGlobal, holdWhileGlobal, deliverWhileTalking, urgent, overMinigame, waitUntilIdle, maxWaitMs } = opts;

    if (!npcId || !text) {
      console.error('[NPCManager] scheduleTimedMessage requires npcId and text');
      return;
    }

    // Use triggerTime if provided, otherwise use delay (defaults to 0)
    const actualDelay = triggerTime !== undefined ? triggerTime : (delay || 0);

    const message = {
      // Identifies the text across a reload (exportTimedMessages): "npc:<id>:<n>" for an
      // NPC's own timedMessages, "map:..." for a mapping's sendTimedMessage
      id: id || `msg:${npcId}:${++this._timedMessageSeq}`,
      npcId,
      text,
      delay: actualDelay, // Store delay separately for event-based triggering
      phoneId: phoneId || 'player_phone',
      targetKnot: targetKnot || null,
      delivered: false,
      waitForEvent: waitForEvent || null,
      skipIfGlobal: skipIfGlobal || null,
      holdWhileGlobal: holdWhileGlobal || null,            // not due while this global is truthy (_checkTimedMessages)
      // urgent is stored as deliverWhileTalking so the save format and the server are unchanged
      deliverWhileTalking: deliverWhileTalking === true || urgent === true,   // exempt from the default hold and E1
      // Show the toast over a lock or terminal (countdown warnings). Undefined when not given:
      // a mapping text rebuilt from a save has lost it (_timedTextOverMinigame)
      overMinigame: typeof overMinigame === 'boolean' ? overMinigame : undefined,
      waitUntilIdle: waitUntilIdle === true,               // held while the player is busy (any minigame, chat, VM, modal)
      maxWaitMs: NPCManager.normaliseMaxWaitMs(maxWaitMs),   // null: DEFAULT_WAIT_IDLE_MAX_MS
      triggerTime: waitForEvent ? null : actualDelay, // Only set triggerTime if not waiting for event
      _armedAt: Number.isFinite(opts.armedAt) ? opts.armedAt : undefined   // counted from an event (_heldByStop)
    };

    this.timedMessages.push(message);

    // After a reload, an NPC's own timed text that was already delivered, or was
    // already counting down, picks up where it was rather than starting over
    if (this._restoredTimedDelivered.has(message.id)) {
      message.delivered = true;
      console.log(`[NPCManager] Timed message ${message.id} was delivered before the reload; not rescheduled`);
      return;
    }
    if (this._restoredTimedPending.has(message.id)) {
      message.triggerTime = this._restoredTimedPending.get(message.id).triggerTime;
      this._restoredTimedPending.delete(message.id);
      console.log(`[NPCManager] Timed message ${message.id} resumed from before the reload (at ${message.triggerTime}ms)`);
      return;
    }

    if (waitForEvent) {
      console.log(`[NPCManager] Scheduled timed message from ${npcId} waiting for event '${waitForEvent}' (delay: ${actualDelay}ms):`, text);
      // Set up event listener for this message
      this._setupEventTriggeredMessage(message, waitForEvent);
    } else {
      console.log(`[NPCManager] Scheduled timed message from ${npcId} at ${actualDelay}ms:`, text);
    }
  }

  // Set up event listener for event-triggered timed message
  _setupEventTriggeredMessage(message, eventName) {
    if (!this.eventDispatcher) {
      console.warn(`[NPCManager] Cannot set up event-triggered message: eventDispatcher not available`);
      return;
    }

    const listener = (eventData) => {
      // Remove event listener since it's one-time
      this.eventDispatcher.off(eventName, listener);
      if (message.delivered || message.triggerTime !== null) return; // resumed after a reload
      console.log(`[NPCManager] Event '${eventName}' fired, scheduling message delivery with ${message.delay}ms delay`);

      // Calculate trigger time as delay from now (when event fired)
      message._armedAt = NPCManager._armStamp();
      message.triggerTime = Date.now() - this.gameStartTime + message.delay;

      console.log(`[NPCManager] Message will be delivered at ${message.triggerTime}ms from game start`);
    };

    this.eventDispatcher.on(eventName, listener);
    console.log(`[NPCManager] Registered event listener for '${eventName}'`);
  }

  // Schedule a timed conversation to start after a delay
  // Similar to timedMessages but for person NPCs (opens person-chat minigame)
  //
  // opts: { npcId, targetKnot, triggerTime (ms from game start) OR delay (ms from now), waitForEvent }
  // waitForEvent: Optional event name to wait for before starting conversation (e.g., 'game_loaded')
  //               When set, the delay is applied AFTER the event fires, not from game start
  //
  // Example: After 3 seconds, automatically open a conversation with test_npc_back at the "group_meeting" knot
  //   scheduleTimedConversation({
  //     npcId: 'test_npc_back',
  //     targetKnot: 'group_meeting',
  //     delay: 3000
  //   })
  //
  // USAGE IN SCENARIO JSON:
  //   {
  //     "id": "test_npc_back",
  //     "displayName": "Back NPC",
  //     "npcType": "person",
  //     "storyPath": "scenarios/ink/test2.json",
  //     "currentKnot": "hub",
  //     "timedConversation": {
  //       "delay": 0,          // Start immediately after event
  //       "targetKnot": "group_meeting",
  //       "waitForEvent": "game_loaded"
  //     }
  //   }
  scheduleTimedConversation(opts) {
    const { npcId, targetKnot, triggerTime, delay, background, waitForEvent, skipIfGlobal, setGlobalOnStart, disableClose, voiced, callLabel, onHangUp, ring, videoCall, videoLabel, participantTag } = opts;

    if (!npcId || !targetKnot) {
      console.error('[NPCManager] scheduleTimedConversation requires npcId and targetKnot');
      return;
    }

    // Use triggerTime if provided, otherwise use delay (defaults to 0)
    const actualDelay = triggerTime !== undefined ? triggerTime : (delay || 0);

    const conversation = {
      npcId,
      targetKnot,
      delay: actualDelay, // Store delay separately for event-based triggering
      background: background, // Optional background image path
      delivered: false,
      waitForEvent: waitForEvent || null,
      triggerTime: waitForEvent ? null : actualDelay, // Only set triggerTime if not waiting for event
      skipIfGlobal: skipIfGlobal || null,     // Skip if this global is already truthy
      setGlobalOnStart: setGlobalOnStart || null, // Set this global to true when conversation fires
      disableClose: disableClose === true, // no ×, no Esc (documented; was dropped before 2026-10-21)
      voiced: voiced === true, // phone-chat: speak the NPC's lines through TTS (F17)
      callLabel: callLabel || null, // phone-chat voiced call: caption under the caller's name
      onHangUp,                     // "none": no Call back when the ring call is ended early (ring.onHangUp wins)
      ring: videoCall === true ? null : (ring || null), // phone-chat: an incoming call that rings (plan 3.1)
      offered: false,                          // a ring offer was made (its delivered mark is saved, A4)
      videoCall: videoCall === true,           // open as a person-chat video call (any npcType)
      videoLabel: videoLabel || null,          // label on the video-call bar
      participantTag: participantTag || null   // participant tag on the video-call bar
    };

    // A ring conversation's delivered mark survives a reload (plan 2.3, A4): the id is the
    // contact, the knot and which of that pair this is, so scenario order keeps it stable.
    if (conversation.ring) {
      const nth = this.timedConversations.filter(c => c.ring && c.npcId === npcId && c.targetKnot === targetKnot).length;
      conversation.id = `conv:${npcId}:${targetKnot}:${nth}`;
    } else if (NPCManager._convSurvivesReload(conversation)) {
      // One waiting on a one-off event: once the event has fired it would be lost on a reload,
      // because the event does not fire again. game_loaded fires on every load, so it needs no id.
      const nth = this.timedConversations.filter(c => !c.ring && c.id && c.npcId === npcId && c.targetKnot === targetKnot).length;
      conversation.id = `convw:${npcId}:${targetKnot}:${nth}`;
    }
    this.timedConversations.push(conversation);

    if (conversation.id && this._restoredTimedDelivered.has(conversation.id)) {
      conversation.delivered = true;
      conversation.offered = true;
      console.log(`[NPCManager] Timed call ${conversation.id} was offered before the reload; not scheduled again`);
      return;
    }
    // Its event fired before the reload: count down the time it had left, and do not wait for the event again
    // A room NPC registers when its room loads, so a restored conversation for one waits for that
    // room (late, not lost; no shipped mission has one) (R1 A2, accepted)
    if (conversation.id && this._restoredConvPending.has(conversation.id)) {
      conversation.triggerTime = this._restoredConvPending.get(conversation.id);
      conversation._restoredPending = true;
      this._restoredConvPending.delete(conversation.id);
      console.log(`[NPCManager] Timed conversation ${conversation.id} resumed from before the reload (at ${conversation.triggerTime}ms)`);
      return;
    }

    if (waitForEvent) {
      console.log(`[NPCManager] Scheduled timed conversation from ${npcId} waiting for event '${waitForEvent}' (delay: ${actualDelay}ms) to knot: ${targetKnot}`);
      // Set up event listener for this conversation
      this._setupEventTriggeredConversation(conversation, waitForEvent);
    } else {
      console.log(`[NPCManager] Scheduled timed conversation from ${npcId} at ${actualDelay}ms to knot: ${targetKnot}`);
    }
  }

  // Set up event listener for event-triggered timed conversation
  _setupEventTriggeredConversation(conversation, eventName) {
    if (!this.eventDispatcher) {
      console.warn(`[NPCManager] Cannot set up event-triggered conversation: eventDispatcher not available`);
      return;
    }

    const listener = (eventData) => {
      if (conversation.delivered || conversation.triggerTime !== null) {
        // Resumed after a reload (restoreTimedMessages): the event must not restart its countdown
        this.eventDispatcher.off(eventName, listener);
        return;
      }
      console.log(`[NPCManager] Event '${eventName}' fired, scheduling conversation delivery with ${conversation.delay}ms delay`);

      // Calculate trigger time as delay from now (when event fired)
      conversation._armedAt = NPCManager._armStamp();
      conversation.triggerTime = Date.now() - this.gameStartTime + conversation.delay;

      console.log(`[NPCManager] Conversation will be delivered at ${conversation.triggerTime}ms from game start`);

      // Remove event listener since it's one-time
      this.eventDispatcher.off(eventName, listener);

      // No delay: start it now rather than on the next 1s tick. The title screen
      // closes on this same game_loaded, and waiting for the tick showed the bare
      // game canvas for up to a second before an opening briefing.
      if ((conversation.delay || 0) <= 0 && !conversation.delivered) {
        conversation.delivered = true;
        this._deliverTimedConversation(conversation);
      }
    };

    this.eventDispatcher.on(eventName, listener);
    conversation._eventListener = { eventName, listener };
    console.log(`[NPCManager] Registered event listener for conversation '${eventName}'`);
  }

  /** A timed conversation that waits on an event other than game_loaded: its countdown is saved. */
  static _convSurvivesReload(conversation) {
    return !!conversation.waitForEvent && conversation.waitForEvent !== 'game_loaded';
  }

  /**
   * Does this timed conversation ring on the phone (a ring offer) rather than open as a scene?
   * A ring conversation from a phone contact, with the ringer installed; a video call is a
   * person-chat whatever the NPC's type.
   */
  _ringsOnPhone(conversation) {
    return !!conversation.ring && typeof window.phoneRinger?.offer === 'function'
      && this.getNPC(conversation.npcId)?.npcType === 'phone' && conversation.videoCall !== true;
  }

  /**
   * Is an opening cutscene still to come? True while a timed conversation that
   * starts within `withinMs` of game start (or of game_loaded) is undelivered and
   * not skipped by its guard global. introduceScenario (helpers.js) waits on this
   * so the Mission Brief popup doesn't end the briefing: the briefing sets its
   * guard global when it starts, so a displaced briefing never comes back.
   * A timed ring call is not an opening cutscene: unanswered it waits under the brief
   * (data-blocks-ring); once answered it counts through callActive().
   */
  hasPendingOpeningConversation(withinMs = 10000) {
    const globals = window.gameState?.globalVariables || {};
    // A timedConversation delivered but queued behind another scene is still to come
    if (this._scriptedCallQueue.some(c => c.opening)) return true;
    // A timed ring call that is queued, ringing or held does NOT hold the brief: the brief carries
    // data-blocks-ring, so the ring waits under it and keeps the time it had left (its full window if
    // it was offered under the brief).
    // An answered call is `connected` and not yet a minigame during the open delay:
    // the brief would open in that gap (A2b R1 M1)
    if (window.phoneRinger?.callActive?.()) return true;
    return this.timedConversations.some(c =>
      !c.delivered &&
      !this._ringsOnPhone(c) &&
      (c.delay || 0) <= withinMs &&
      (!c.waitForEvent || c.waitForEvent === 'game_loaded') &&
      !(c.skipIfGlobal && globals[c.skipIfGlobal]));
  }

  // Start checking for timed messages (call this when game starts)
  startTimedMessages() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
    
    this.gameStartTime = Date.now();
    
    // Check every second for messages that need to be delivered
    this.timerInterval = setInterval(() => {
      this._checkTimedMessages();
    }, 1000);
    
    console.log('[NPCManager] Started timed messages system');
  }

  // Stop checking for timed messages (cleanup)
  stopTimedMessages() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  /** When this event object was first handled by any mapping (one emit hands every listener the same object). */
  _eventFirstHandled(eventData) {
    const now = Date.now();
    if (!eventData || typeof eventData !== 'object') return now;
    if (!this._eventSeenAt) this._eventSeenAt = new WeakMap();
    if (!this._eventSeenAt.has(eventData)) this._eventSeenAt.set(eventData, now);
    return this._eventSeenAt.get(eventData);
  }

  /** The stop's start, or earlier when the event that opened the debrief sent things first (ending-check.js). */
  static _ownFrom(since) {
    if (since === null || since === undefined) return since;
    let own = null;
    try { own = window.endingCheck?.debriefOwnFrom?.() ?? null; } catch (e) { own = null; }
    return Number.isFinite(own) && own < since ? own : since;
  }

  /** Wall time a countdown starts from an event. Reads the stop first, so one armed during it is not held. */
  static _armStamp() {
    try { window.scenarioTimersStoppedSince?.(); } catch (e) { /* no dispatcher */ }
    return Date.now();
  }

  /** A text or call held by the stop: counting down from before it began (or restored from a save). */
  _heldByStop(item, since) {
    if (item?._debriefOwn === true || since === null || since === undefined) return false;
    return !(Number.isFinite(item?._armedAt) && item._armedAt >= NPCManager._ownFrom(since));
  }

  /** A saved mapping text ("map:<event key>:<epoch ms>") sent once the saved final debrief had begun. */
  static _sentInSavedDebrief(id) {
    const m = /^map:.*:(\d+)$/.exec(String(id || ''));
    if (!m) return false;
    try { return window.endingCheck?.armedInSavedDebrief?.(Number(m[1])) === true; } catch (e) { return false; }
  }

  /** The stop's start this tick (null when none). At a thaw the held ones move on by the stopped time; when one stop
   *  ended and another began between two calls, by the time between their starts. */
  _tendTimedStop(now) {
    let since = null;
    try { since = window.scenarioTimersStoppedSince?.(now) ?? null; } catch (e) { since = null; }
    const was = this._timedStopSince ?? null;
    if (was !== null && since !== was) {
      const away = Math.max(0, (since ?? now) - was);
      for (const item of [...this.timedMessages, ...this.timedConversations]) {
        if (!item.delivered && item.triggerTime !== null && item.triggerTime !== undefined && this._heldByStop(item, was)) item.triggerTime += away;
      }
      for (const [id, t] of this._restoredConvPending) this._restoredConvPending.set(id, t + away);
    }
    this._timedStopSince = since;
    return since;
  }

  // Check if any timed messages need to be delivered
  _checkTimedMessages() {
    const now = Date.now();
    const elapsed = now - this.gameStartTime;
    // The final debrief has begun or the mission is over: texts and calls counting down from before then wait
    // (and move on by the stop at a thaw); ones the debrief or ending started go as normal
    const stopSince = this._tendTimedStop(now);

    window.mailScheduler?.tick?.(now); // mail replies and timed mail (mail-scheduler.js)
    window.callAway?.tick?.();          // people called away from their desks (call-away.js)
    const holdState = this._readHoldState(now);   // every tick, so _idleSince never goes stale
    this._releaseGlobalHolds(now, holdState);

    // Texts due together are paced (E6): in trigger order, at most one per phoneTextGapMs, so
    // a burst reads as a sequence. A text dropped by skipIfGlobal takes no slot.
    const gap = this._phoneTextGapMs();
    // A held text is not delivered, not marked and takes no pacing slot; it stays in timedMessages
    // and the export until the hold lifts (timed-text-hold.js).
    const holds = new Map();
    const due = this.timedMessages
      .filter(m => m.triggerTime !== null && !m.delivered && elapsed >= m.triggerTime && !this._heldByStop(m, stopSince))
      .filter(m => { holds.set(m, this._timedHold(m, elapsed, holdState)); return holds.get(m) !== 'hold'; })
      .filter(m => {   // a text whose global is on stays undelivered and takes no pacing slot; _releaseGlobalHolds delivers it (lead, call gate, gap)
        if (m.holdWhileGlobal && this._skipGlobalSet(m.holdWhileGlobal)) { m._globalHeldAt = m._globalHeldAt || now; return false; }
        return !m._globalHeldAt;
      })
      .filter(m => !this._heldForCall(m, elapsed))
      .sort((a, b) => a.triggerTime - b.triggerTime);
    for (const message of due) {
      if (message.delivered) continue;   // already flushed ahead of an urgent text
      const dropped = message.skipIfGlobal && this._skipGlobalSet(message.skipIfGlobal);
      if (!dropped && this._lastTimedTextAt && now - this._lastTimedTextAt < gap) break;
      // false: the NPC isn't registered yet (its room loads after a reload); try next tick
      const result = this._deliverHeldAware(message, holds.get(message), elapsed, holdState);
      if (result === false) continue;
      message.delivered = true;
      if (result === 'shown') this._lastTimedTextAt = now;
    }

    // Also check timed conversations
    for (const conversation of this.timedConversations) {
      // Skip conversations that haven't been triggered yet (waiting for event)
      if (conversation.triggerTime === null) {
        continue;
      }

      if (!conversation.delivered && elapsed >= conversation.triggerTime && !this._heldByStop(conversation, stopSince)) {
        // One resumed from a save may come due before its NPC has registered: try again next tick
        if (this._deliverTimedConversation(conversation) === false && conversation._restoredPending) continue;
        conversation.delivered = true;
      }
    }
  }

  /**
   * The player's state for this tick's timed-text holds. With the root `holdTimedTexts: false`
   * only the older opt-in holds apply (waitUntilIdle, holdTimedTextsWhileTalking).
   * @param {number} now
   */
  _readHoldState(now) {
    if (window.gameScenario?.holdTimedTexts === false) {
      const e1Talking = window.gameScenario.holdTimedTextsWhileTalking === true && playerIsTalking();
      return { scenarioOff: true, e1Talking, busy: playerIsBusy() };
    }
    // A connected call counts between its lines too, and the Resume overlay is seen by neither check
    const callOrOverlay = !!window.phoneRinger?.callActive?.() || loadOverlayUp();
    const talking = callOrOverlay || playerIsTalking();
    const busy = playerIsBusy() || missionBriefUpcoming();
    if (talking || busy) this._idleSince = null;
    else if (this._idleSince === null) this._idleSince = now;
    // The settle and a scripted scene opening or queued stop a text landing between two chained chats
    const settledIdle = this._idleSince !== null && now - this._idleSince >= TIMED_TEXT_SETTLE_MS
      && !this._scriptedCallBusy() && this._scriptedCallQueue.length === 0;
    const onScreen = callOrOverlay ? null : phoneThreadAtRest();
    const screenBusy = !!onScreen && (screenOverPlayer() || missionBriefUpcoming());
    return { scenarioOff: false, talking, busy, settledIdle, onScreen, screenBusy };
  }

  /**
   * The state as it applies to one text. A text for the thread on screen at rest is not held by
   * that thread's choices, nor made to settle; anything else open over the phone still holds it.
   */
  _holdStateFor(m, state) {
    if (!state.onScreen || state.onScreen !== m.npcId) return state;
    return { ...state, talking: false, busy: state.screenBusy, settledIdle: true };
  }

  /** timedTextHold() for one due text; `maxWaitMs` only counts with `waitUntilIdle`. */
  _timedHold(m, elapsed, state) {
    if (state.e1Talking && !m.deliverWhileTalking) return 'hold';
    const capMs = (m.waitUntilIdle && NPCManager.normaliseMaxWaitMs(m.maxWaitMs)) || NPCManager.DEFAULT_WAIT_IDLE_MAX_MS;
    const own = this._holdStateFor(m, state);
    // The cap is a promise to a busy player, so its clock starts when the busy hold first takes the
    // text (the settle included) and is then left running. Not saved: a reload starts it again.
    if (!own.talking && (own.busy || own.settledIdle === false)
      && !(m.holdWhileGlobal && this._skipGlobalSet(m.holdWhileGlobal))) m._busyHoldFrom ??= elapsed;
    return timedTextHold(m, elapsed, { ...own, capMs, busyFrom: m._busyHoldFrom });
  }

  /** Deliver a text whose hold has lifted, with what the hold decision asks of delivery. */
  _deliverHeldAware(message, hold, elapsed, state) {
    if (!(message.skipIfGlobal && this._skipGlobalSet(message.skipIfGlobal)) && this.getNPC(message.npcId)) this._flushRingHeld(message.npcId, message);
    if (!state.scenarioOff) {
      const dropped = message.skipIfGlobal && this._skipGlobalSet(message.skipIfGlobal);
      if (message.deliverWhileTalking && !dropped && this.getNPC(message.npcId)) this._flushHeldBefore(message, elapsed, state.talking || state.busy);
      // Released by the cap with a screen still open: the toast must survive until it closes
      message._heldPastCap = hold === 'cap';
    }
    return this._deliverTimedMessage(message);
  }

  /**
   * Before an urgent text, put the same contact's earlier held texts in the thread so it reads in
   * order. Texts held by a global stay: what they say is not true yet.
   */
  _flushHeldBefore(urgent, elapsed, screenUp) {
    const earlier = this.timedMessages
      .filter(m => m !== urgent && m.npcId === urgent.npcId && !m.delivered && !m._globalHeldAt
        && !(m.holdWhileGlobal && this._skipGlobalSet(m.holdWhileGlobal))
        && m.triggerTime !== null && m.triggerTime <= urgent.triggerTime && elapsed >= m.triggerTime)
      .sort((a, b) => a.triggerTime - b.triggerTime);
    for (const m of earlier) {
      // A free player gets the toasts. Over a chat or screen, one is kept only where it is the sole
      // way into the text's knot
      const needsToast = !!m.targetKnot && !!this.barkSystem?._knotOnlyViaToast?.({ npcId: m.npcId, startKnot: m.targetKnot });
      if (this._deliverTimedMessage(m, { rowOnly: screenUp && !needsToast }) !== false) m.delivered = true;
    }
  }

  /**
   * Before a newer text from a contact goes in the thread, put in the ones a ringing call has kept back, so a
   * reply never comes before the text it follows. That includes ones the tick after the ring has not reached
   * yet. Only the thread line and badge go in early: while the call rings, their toasts still wait for it.
   * Texts held by a global stay: what they say is not true yet.
   * @param {string} npcId
   * @param {Object} [newer] the timed text about to go out; without it, one sent now
   */
  _flushRingHeld(npcId, newer = null) {
    const elapsed = Date.now() - this.gameStartTime;
    const stopSince = this._timedStopSince ?? null;
    const newerAt = newer ? this.timedMessages.indexOf(newer) : -1;   // due at the same moment: the order they were queued
    const goesFirst = (m, i) => !newer || m.triggerTime < newer.triggerTime || (m.triggerTime === newer.triggerTime && (newerAt < 0 || i < newerAt));
    const earlier = this.timedMessages
      .filter((m, i) => m !== newer && m.npcId === npcId && !m.delivered && !m._globalHeldAt
        && !(m.holdWhileGlobal && this._skipGlobalSet(m.holdWhileGlobal))
        && m.triggerTime !== null && elapsed >= m.triggerTime && goesFirst(m, i)
        && !this._heldByStop(m, stopSince)
        && (m._ringHeld || this._heldForRing(m)))
      .sort((a, b) => a.triggerTime - b.triggerTime);
    for (const m of earlier) if (this._deliverTimedMessage(m) !== false) m.delivered = true;
  }

  /** Does a ringing call keep this text back? Remembered on the text, for _flushRingHeld. */
  _heldForRing(m) {
    if (m.deliverWhileTalking || !window.phoneRinger?.ringHoldsTexts?.() || this._timedTextOverMinigame(m)) return false;
    return (m._ringHeld = true);
  }

  /**
   * Is a due text held by a call? While any call rings, every contact's text waits until the player has
   * answered it or let it go (phoneRinger.ringHoldsTexts). While the text's own contact is on the line,
   * it would land between two lines of the call in the same thread, so it waits too. Either way it goes
   * out on the first tick after, in trigger order. A text with `deliverWhileTalking` is exempt, and a ring
   * doesn't hold a countdown text (`overMinigame`). Bounded like `waitUntilIdle`: past
   * DEFAULT_WAIT_IDLE_MAX_MS from its due time it is delivered anyway.
   * @param {Object} m
   * @param {number} elapsed ms since game start
   * @returns {boolean}
   */
  _heldForCall(m, elapsed) {
    if (m.deliverWhileTalking) return false;
    if (elapsed - m.triggerTime >= NPCManager.DEFAULT_WAIT_IDLE_MAX_MS) return false;
    return this._heldForRing(m) || window.phoneRinger?.stateOf?.(m.npcId) === 'connected';
  }

  /**
   * Is this text shown over an open minigame? A mapping text rebuilt from a save has no flag: the
   * server does not keep it. Its id is "map:<npcId>:<eventPattern>:<handlerIndex>:<time>", so read
   * the mapping again, and only trust it if the pattern and message still match what was saved
   * (the scenario may have been edited since, or the server cut a long id).
   */
  _timedTextOverMinigame(message) {
    if (typeof message.overMinigame === 'boolean') return message.overMinigame;
    const parts = String(message.id).split(':');
    if (parts[0] !== 'map' || parts.length < 5) return false;
    const npc = this.getNPC(parts[1]);
    const mapping = this._normalizeEventMappings(npc?.eventMappings)[Number(parts[parts.length - 2])];
    message.overMinigame = !!mapping && mapping.eventPattern === parts.slice(2, -2).join(':')
      && mapping.sendTimedMessage?.message === message.text
      && mapping.sendTimedMessage.overMinigame === true;
    return message.overMinigame;
  }

  // Deliver a timed message (add to history and show bark)
  _deliverTimedMessage(message, { rowOnly = false } = {}) {
    const npc = this.getNPC(message.npcId);
    if (!npc) {
      if (!message._warnedMissing) {
        console.warn(`[NPCManager] Cannot deliver timed message yet: NPC ${message.npcId} not registered`);
        message._warnedMissing = true;
      }
      return false;
    }

    // Skip if a guard global is already truthy (e.g. don't nag about ESD after it's been pressed).
    if (message.skipIfGlobal) {
      if (this._skipGlobalSet(message.skipIfGlobal)) {
        console.log(`[NPCManager] Skipping timed message from ${message.npcId}: global '${message.skipIfGlobal}' is already set`);
        return;
      }
    }
    
    // Add message to conversation history (represents the incoming mobile chat message)
    this.addMessage(message.npcId, 'npc', message.text, { 
      timed: true,
      phoneId: message.phoneId
    });
    
    // Update phone badge if updatePhoneBadge function exists
    if (window.updatePhoneBadge && message.phoneId) {
      window.updatePhoneBadge(message.phoneId);
    }
    
    // Show bark notification
    if (this.barkSystem && !rowOnly) {
      this.barkSystem.showBark({
        npcId: npc.id,
        npcName: npc.displayName,
        message: message.text,
        avatar: npc.avatar,
        inkStoryPath: npc.storyPath,
        startKnot: message.targetKnot || null,   // none: a click reopens the thread (npc-barks.js)
        phoneId: message.phoneId,
        // A timed message is a text in the phone whoever sends it (B2: the phone notification)
        channel: 'phone',
        ...(message._heldPastCap ? { heldPastCap: true } : {}),
        ...(message.deliverWhileTalking ? { urgent: true } : {}),   // shown even while a call rings
        ...(this._timedTextOverMinigame(message) ? { overMinigame: true } : {}),
        useTTS: npc.npcType === 'person' && !!npc.voice,
        // Same guard as at delivery: if the global is set by the time it's released, drop it
        stillValid: message.skipIfGlobal
          ? () => !this._skipGlobalSet(message.skipIfGlobal)
          : undefined
      });
    }
    
    console.log(`[NPCManager] Delivered timed message from ${message.npcId}:`, message.text);
    return 'shown';
  }

  /** Minimum ms between two timed phone texts (E6): manager property, else window override, else 4.5 s. */
  _phoneTextGapMs() {
    const own = Number(this.phoneTextGapMs);
    if (Number.isFinite(own) && own >= 0) return own;
    const w = typeof window !== 'undefined' ? Number(window.BE_PHONE_TEXT_GAP_MS) : NaN;
    return Number.isFinite(w) && w >= 0 ? w : 4500;
  }

  // Deliver a timed conversation (start person-chat or phone-chat minigame at specified knot)
  _deliverTimedConversation(conversation) {
    const npc = this.getNPC(conversation.npcId);
    if (!npc) {
      console.warn(`[NPCManager] Cannot deliver timed conversation: NPC ${conversation.npcId} not found`);
      return false;
    }

    // Skip this conversation if a guard global variable is already truthy.
    // Used to prevent replaying one-shot cutscenes (e.g. opening briefing) on session resume.
    if (conversation.skipIfGlobal) {
      if (this._skipGlobalSet(conversation.skipIfGlobal)) {
        console.log(`[NPCManager] Skipping timed conversation for ${conversation.npcId}: global '${conversation.skipIfGlobal}' is already set`);
        conversation._dropped = true;
        return;
      }
    }

    if (!window.MinigameFramework || typeof window.MinigameFramework.startMinigame !== 'function') {
      console.warn(`[NPCManager] MinigameFramework not available to start conversation for timed conversation`);
      return;
    }

    // Opens at once, as it always has, unless another scripted conversation is
    // starting or open: then it waits its turn (_queueScriptedConversation)
    // A video call is always a person-chat, whatever the NPC's type (as for an event mapping)
    const isVideo = conversation.videoCall === true;
    const isPhone = npc.npcType === 'phone' && !isVideo;
    if (this._ringsOnPhone(conversation)) {
      // An incoming call that rings. It is marked delivered by the caller, and its
      // setGlobalOnStart is applied by the ringer at the first ring (plan 2.3).
      // npc.currentKnot is not moved here: a call that is declined, missed or still
      // queued would leave the thread to open on the call knot as silent texts
      // (A2b R1 M2). openCall passes the knot as startKnot.
      const outcome = window.phoneRinger.offer({
        npcId: conversation.npcId,
        knot: conversation.targetKnot,
        ring: conversation.ring,
        disableClose: conversation.disableClose === true,
        callLabel: conversation.callLabel || null,
        onHangUp: conversation.onHangUp,
        once: true,   // a timedConversation is delivered once
        opening: true,
        setGlobalOnStart: conversation.setGlobalOnStart ? { [conversation.setGlobalOnStart]: true } : null
      });
      conversation.offered = true;
      console.log(`[NPCManager] Timed conversation from ${conversation.npcId} → ring offer: ${outcome}`);
      return;
    }
    this._queueScriptedConversation({
      npcId: conversation.npcId,
      label: 'timedConversation',
      threadKnot: conversation.targetKnot,   // not `knot`: that would join the duplicate match; read by holdChatCutByDamage
      sceneType: isPhone ? 'phone-chat' : 'person-chat',
      startDelayMs: 0,
      opening: true,
      // Dropped for good (a start refused or failed three times): delivered, so a reload does not replay it
      onDrop: () => { conversation._dropped = true; },
      // Queued behind another scene (or retried after a refused start): its guard may have been set meanwhile
      dropIf: () => {
        if (conversation.skipIfGlobal && this._skipGlobalSet(conversation.skipIfGlobal)) {
          console.log(`[NPCManager] Skipping timed conversation for ${conversation.npcId}: global '${conversation.skipIfGlobal}' is already set`);
          conversation._dropped = true;
          return true;
        }
        return false;
      },
      beforeOpen: () => {
        // Update NPC's current knot to the target knot
        npc.currentKnot = conversation.targetKnot;
        console.log(isPhone
          ? `📱 Starting timed phone conversation for ${conversation.npcId} at knot: ${conversation.targetKnot}`
          : `🎭 Starting timed person conversation for ${conversation.npcId} at knot: ${conversation.targetKnot}`);
      },
      onStart: (started) => {
        // Opened: a reload from now on must not play it again (exportTimedMessages)
        if (started) conversation._started = true;
        // Mark the guard global once it has really opened, so that reloads during the cutscene
        // also skip it. Not while it is queued, and not on a refused start (a KO): a reload then
        // must still play it. The ink loads after this (async), so it reads the guard as set.
        if (conversation.setGlobalOnStart && window.gameState?.globalVariables) {
          const startVarName = conversation.setGlobalOnStart;
          const startOldValue = window.gameState.globalVariables[startVarName];
          window.gameState.globalVariables[startVarName] = true;
          window.eventDispatcher?.emit(`global_variable_changed:${startVarName}`, {
            name: startVarName, value: true, oldValue: startOldValue
          });
          console.log(`[NPCManager] Set global '${conversation.setGlobalOnStart}' = true for ${conversation.npcId}`);
        }
      },
      params: () => isPhone
        ? {
          npcId: conversation.npcId,
          phoneId: npc.phoneId || 'player_phone',
          title: 'Phone',
          theme: npc.phoneTheme,
          disableClose: conversation.disableClose === true,
          voiced: conversation.voiced === true,
          callLabel: conversation.callLabel || null
        }
        : {
          npcId: conversation.npcId,
          title: (npc.shownName && this.contactShownName(npc)) || npc.displayName || conversation.npcId,
          background: conversation.background, // Optional background image path
          disableClose: conversation.disableClose === true,
          ...(isVideo ? {
            videoCall: true,
            videoLabel: conversation.videoLabel || null,
            participantTag: conversation.participantTag || null
          } : {})
        }
    });

    console.log(`[NPCManager] Delivered timed conversation from ${conversation.npcId} to knot: ${conversation.targetKnot}`);
  }

  /**
   * Timed texts for the server (state-sync.js), so a reload between an event and
   * its delayed text doesn't lose the text (E12). A mapping marks a onceOnly handler
   * as fired at the event, so without this the text was gone for good.
   * - pending: texts already counting down, with the time left. skipIfGlobal stays
   *   with them and is checked at delivery, as before.
   * - delivered: ids of NPC-level timedMessages already delivered, so the copy that
   *   registerNPC schedules again after a reload doesn't arrive a second time.
   * - held (only when any): mappings held by holdWhileGlobal (_exportGlobalHeld).
   * @returns {{ pending: Array, delivered: Array<string>, held?: Array }}
   */
  exportTimedMessages() {
    const nowMs = Date.now();
    const elapsedNow = nowMs - this.gameStartTime;
    // Held by the stop (the final debrief has begun, or the mission is over): the time left as it stood then
    // Through _tendTimedStop, so a save after a thaw that no tick has seen yet moves the held ones on first (it only
    // shifts trigger times: it delivers nothing)
    const stopSince = this._tendTimedStop(nowMs);
    const stoodAt = stopSince === null ? elapsedNow : Math.min(nowMs, stopSince) - this.gameStartTime;
    let elapsed = stoodAt;
    const pending = [];
    const dueAt = new Map(); // pending row -> when it was due, for the order they are saved in
    const delivered = [];
    // A ring conversation that has been offered must not be scheduled again after a reload (A4)
    // A timed conversation waiting on a one-off event, whose event has fired: the time left, or 0 when
    // it is due and waiting its turn (queued behind a scene, or held by a knock-out). Once it has
    // opened, or was dropped by its skipIfGlobal, its id goes in delivered.
    const conversations = [];
    for (const c of this.timedConversations) {
      if (!c.id || c.id.length > 300) continue;
      if (c.offered || c._started || c._dropped) {
        if (!delivered.includes(c.id)) delivered.push(c.id);
        continue;
      }
      if (c.triggerTime === null || c.triggerTime === undefined || !NPCManager._convSurvivesReload(c)) continue;
      const at = this._heldByStop(c, stopSince) ? stoodAt : elapsedNow;
      conversations.push({ id: c.id, remainingMs: Math.max(0, Math.round(c.triggerTime - at)) });
    }
    // Restored ones not yet claimed by a registration still count. An id the scenario no longer has
    // stays here for the game's life: harmless, and it can schedule nothing the scenario lacks (R1 A4, accepted)
    for (const [id, triggerTime] of this._restoredConvPending) {
      if (!conversations.some(c => c.id === id)) conversations.push({ id, remainingMs: Math.max(0, Math.round(triggerTime - elapsed)) });
    }
    for (const m of this.timedMessages) {
      if (m.delivered) {
        if (typeof m.id === 'string' && m.id.startsWith('npc:')) delivered.push(m.id);
        continue;
      }
      if (m.triggerTime === null || m.triggerTime === undefined) continue; // still waiting for its event
      elapsed = this._heldByStop(m, stopSince) ? stoodAt : elapsedNow;
      pending.push({
        id: m.id,
        npcId: m.npcId,
        text: m.text,
        remainingMs: Math.max(0, Math.round(m.triggerTime - elapsed)),
        phoneId: m.phoneId,
        targetKnot: m.targetKnot || null,
        skipIfGlobal: m.skipIfGlobal || null,
        ...(m.holdWhileGlobal ? { holdWhileGlobal: m.holdWhileGlobal } : {}),
        ...(m.deliverWhileTalking ? { deliverWhileTalking: true } : {}),
        ...(m.waitUntilIdle ? { waitUntilIdle: true } : {}),
        ...(m.waitUntilIdle && m.maxWaitMs ? { maxWaitMs: m.maxWaitMs } : {})
      });
      dueAt.set(pending[pending.length - 1], m.triggerTime);
    }
    // Restored NPC-level state not yet claimed by a registration still counts
    for (const id of this._restoredTimedDelivered) {
      if (!delivered.includes(id)) delivered.push(id);
    }
    // Overdue rows all save as 0 ms left, so the list itself carries which came first (a stable sort)
    pending.sort((x, y) => dueAt.get(x) - dueAt.get(y));
    const held = this._exportGlobalHeld();
    const out = held.length ? { pending, delivered, held } : { pending, delivered };
    if (conversations.length) out.conversations = conversations;
    return out;
  }

  /**
   * Restore exportTimedMessages() output on load (game.js). Mapping texts are queued
   * now; an NPC's own timedMessages are matched by id when registerNPC schedules them.
   * Held mappings (`held`) go back into _globalHeld, or wait for their NPC to register.
   * @param {{ pending?: Array, delivered?: Array<string>, held?: Array }} saved
   */
  restoreTimedMessages(saved) {
    if (!saved || typeof saved !== 'object') return;
    const elapsed = Date.now() - this.gameStartTime;
    for (const id of Array.isArray(saved.delivered) ? saved.delivered : []) {
      if (typeof id !== 'string') continue;
      this._restoredTimedDelivered.add(id);
      const existing = this.timedMessages.find(m => m.id === id);
      if (existing) existing.delivered = true;
      const conv = this.timedConversations.find(c => c.id === id);
      if (conv) { conv.delivered = true; conv.offered = true; }
    }
    // Timed conversations counting down at the save. Matched by id only against what the scenario
    // schedules: npc and knot are never taken from the save.
    for (const p of Array.isArray(saved.conversations) ? saved.conversations : []) {
      if (!p || typeof p.id !== 'string' || !p.id || this._restoredTimedDelivered.has(p.id)) continue;
      const triggerTime = elapsed + Math.max(0, Number(p.remainingMs) || 0);
      const existing = this.timedConversations.find(c => c.id === p.id);
      if (!existing) { this._restoredConvPending.set(p.id, triggerTime); continue; }
      if (existing.delivered) continue;
      existing.triggerTime = triggerTime;
      existing._restoredPending = true;
      if (existing._eventListener && this.eventDispatcher) {
        this.eventDispatcher.off(existing._eventListener.eventName, existing._eventListener.listener);
        existing._eventListener = null;
      }
    }
    let queued = 0;
    for (const p of Array.isArray(saved.pending) ? saved.pending : []) {
      if (!p || typeof p.npcId !== 'string' || typeof p.text !== 'string' || !p.text) continue;
      const triggerTime = elapsed + Math.max(0, Number(p.remainingMs) || 0);
      const id = typeof p.id === 'string' ? p.id : null;
      if (id && id.startsWith('npc:')) {
        const existing = this.timedMessages.find(m => m.id === id);
        if (existing) {
          if (!existing.delivered) existing.triggerTime = triggerTime;
        } else {
          this._restoredTimedPending.set(id, { triggerTime });
        }
        continue;
      }
      if (id && this.timedMessages.some(m => m.id === id)) continue;
      this.timedMessages.push({
        id: id || `msg:${p.npcId}:${++this._timedMessageSeq}`,
        npcId: p.npcId,
        text: p.text,
        delay: 0,
        phoneId: p.phoneId || 'player_phone',
        targetKnot: p.targetKnot || null,
        delivered: false,
        waitForEvent: null,
        skipIfGlobal: p.skipIfGlobal || null,
        holdWhileGlobal: p.holdWhileGlobal || null,
        deliverWhileTalking: p.deliverWhileTalking === true,
        waitUntilIdle: p.waitUntilIdle === true,
        maxWaitMs: NPCManager.normaliseMaxWaitMs(p.maxWaitMs),
        triggerTime,
        // Sent by the debrief before the reload: it still arrives while the timers are stopped
        ...(NPCManager._sentInSavedDebrief(id) ? { _debriefOwn: true } : {})
      });
      queued++;
    }
    console.log(`📨 Restored ${queued} pending timed message(s)`);
    // The room reset create() runs after this restore keeps these rows (clearDormancyHolds)
    const restoreGen = ++this._heldRestoreGen;
    this._heldRestoreUnreset = true;
    for (const h of Array.isArray(saved.held) ? saved.held : []) {
      if (!h || typeof h.npcId !== 'string' || typeof h.eventPattern !== 'string' || typeof h.global !== 'string'
        || !Number.isInteger(h.handlerIndex) || h.handlerIndex < 0) continue;
      // No drop for an NPC that is not registered yet: at restore the served scenario lists no room NPCs
      // (they register later in create()), so a row waits in _restoredGlobalHeldPending for registerNPC
      const entry = {
        npcId: h.npcId, eventPattern: h.eventPattern, handlerIndex: h.handlerIndex, global: h.global,
        heldAtElapsedMs: Math.max(0, Math.round(Number(h.heldAtElapsedMs) || 0)),
        eventData: NPCManager.heldEventDataForSave(h.eventData), restoreGen
      };
      if (this._restoreGlobalHeldEntry(entry) !== 'pending') continue;
      const key = `${entry.npcId}:${entry.eventPattern}:${entry.handlerIndex}`;
      const waiting = this._restoredGlobalHeldPending.find(p => `${p.npcId}:${p.eventPattern}:${p.handlerIndex}` === key);
      if (waiting) waiting.restoreGen = restoreGen;
      else this._restoredGlobalHeldPending.push(entry);
    }
  }

  /**
   * Phone threads for the server (state-sync.js), so a reload keeps the texts, their
   * read state, the story position (and with it any pending choice) and the contacts
   * listed only because they have a thread (E9). One entry per phone NPC that has a
   * thread or a story position.
   * @param {Object} [opts]
   * @param {boolean} [opts.onlyChanged] - only NPCs changed since markPhoneStateSynced
   *   (keeps the unload flush small)
   * @param {function} [opts.keyOf] - how an entry is serialised for the
   *   "changed since last save" compare (SYNC_DELTAS_PLAN 2.1). Defaults to
   *   JSON.stringify; the sync passes stableJson so a thread restored in jsonb
   *   key order still matches its seed and is not resent on the first sync after
   *   a load. Passed in, not imported, so no node harness copy list changes.
   * @returns {Object} { npcId: { history, storyState, storyPath, currentKnot, ... } }
   */
  exportPhoneState({ onlyChanged = false, keyOf = JSON.stringify } = {}) {
    const out = {};
    for (const npc of this.npcs.values()) {
      if (npc.npcType !== 'phone') continue;
      const entry = this._phoneStateEntry(npc);
      const needsWhole = this._phoneNeedsWhole.has(npc.id);
      if (!entry) {
        // The server still holds a call slot for a contact that has nothing else to save: tell it
        // the slot is gone (A4 R1 m2). Sent once; the sync records the marker as what it holds.
        // A contact flagged for a whole form sends it too, so a cleared thread is cleared there.
        const sent = this._phoneStateSent.get(npc.id);
        let hadSlot = false;
        try { hadSlot = !!(sent && JSON.parse(sent).pendingCall); } catch (e) { /* ignore */ }
        if (hadSlot || needsWhole) {
          const marker = { history: [], pendingCall: null };
          this._phoneWire.set(marker, { kind: 'marker', key: keyOf(marker), flagGen: this._phoneFlagGen(npc.id) });
          out[npc.id] = marker;
        }
        continue;
      }
      const key = keyOf(entry);
      if (onlyChanged && !needsWhole && this._phoneStateSent.get(npc.id) === key) continue;
      const delta = onlyChanged && !needsWhole ? this._phoneDelta(npc, entry, key, keyOf) : null;
      if (delta) {
        out[npc.id] = delta;
        continue;
      }
      // The whole form (today's entry, byte for byte). What a stated cursor would turn it into is
      // remembered with it, for markPhoneStateSynced.
      const rows = this._phoneRows(npc);
      const carried = entry.history.length;
      const meta = { kind: 'whole', key, carried, ack: null, flagGen: this._phoneFlagGen(npc.id) };
      if (carried <= rows.length) meta.ack = this._phoneAckFor(rows, carried, carried - rows.length, entry, keyOf);
      this._phoneWire.set(entry, meta);
      out[npc.id] = entry;
    }
    // Saved threads for NPCs this session hasn't registered yet are kept as they are
    for (const [npcId, saved] of this._savedPhoneState) {
      if (!(npcId in out) && !this.npcs.has(npcId) && !onlyChanged) out[npcId] = saved;
    }
    return out;
  }

  /**
   * A delta entry for a contact the server has stated a cursor for, or null when it must go whole
   * (PHONE_STATE_DELTA_SYNC_PLAN 3.5). Pure: nothing is recorded until markPhoneStateSynced.
   */
  _phoneDelta(npc, entry, key, keyOf) {
    const C = NPCManager;
    const ack = this._phoneAck.get(npc.id);
    if (!ack) return null;
    const rows = this._phoneRows(npc);
    const { acked, base } = ack;
    if (base + rows.length < acked) return null;
    // The confirmed rows the server still holds must be the rows it was given
    const lo = Math.max(acked - C.PHONE_HISTORY_MAX_MESSAGES, base, 0);
    const prefix = rows.slice(lo - base, acked - base);
    if (keyOf(prefix.map(C._phoneRowWithoutRead)) !== ack.prefixKey) return null;
    const read = [];
    for (let i = 0; i < prefix.length; i++) {
      const pos = lo + i;
      if (!prefix[i].read) {
        if (!ack.unread.has(pos)) return null; // a confirmed row unread that the server holds as read
      } else if (ack.unread.has(pos)) {
        read.push(pos);
      }
    }
    const add = rows.slice(acked - base);
    if (add.length > C.PHONE_HISTORY_MAX_MESSAGES) return null;
    const wire = { seq: acked };
    const last = acked - 1 - base;
    if (acked > 0 && last >= 0 && last < rows.length) {
      const row = rows[last];
      // An undated row carries 0, never null (Rails strips nulls from JSON arrays); the server compares (timestamp or 0)
      wire.after = [row.type, Number.isFinite(row.timestamp) ? row.timestamp : 0, [...row.text].length];
    }
    if (add.length > 0) wire.add = add;
    if (read.length > 0) wire.read = read;
    let changed = add.length > 0 || read.length > 0;
    for (const name of C.PHONE_FIELD_NAMES) {
      const has = entry[name] !== undefined;
      if ((has ? keyOf(entry[name]) : undefined) === ack.fields[name]) continue;
      wire[name] = has ? entry[name] : null;
      changed = true;
    }
    if (!changed) return null; // nothing a delta can say: send the whole form
    const newAcked = base + rows.length;
    this._phoneWire.set(wire, {
      kind: 'delta', key, expected: acked + add.length,
      ack: this._phoneAckFor(rows, newAcked, base, entry, keyOf)
    });
    return wire;
  }

  static _phoneRowWithoutRead(row) {
    const copy = { ...row };
    delete copy.read;
    return copy;
  }

  /**
   * The ack record for a thread the server holds up to position `acked` (exclusive), where `rows`
   * is the in-memory thread and `base` the position of rows[0]: a key of the rows in the server's
   * window with `read` left out, the positions still unread, and a key per field.
   */
  _phoneAckFor(rows, acked, base, entry, keyOf) {
    const C = NPCManager;
    const lo = Math.max(acked - C.PHONE_HISTORY_MAX_MESSAGES, base, 0);
    const window = rows.slice(lo - base, acked - base);
    const unread = new Set();
    window.forEach((row, i) => { if (!row.read) unread.add(lo + i); });
    const fields = {};
    for (const name of C.PHONE_FIELD_NAMES) {
      if (entry[name] !== undefined) fields[name] = keyOf(entry[name]);
    }
    return { acked, base, prefixKey: keyOf(window.map(C._phoneRowWithoutRead)), unread, fields };
  }

  /**
   * Record what the server now holds, after a sync that included exportPhoneState().
   * keyOf must match the one exportPhoneState was called with (SYNC_DELTAS_PLAN 2.1).
   * serverSeq and resync are the answer's phoneSeq and phoneResync (PHONE_STATE_DELTA_SYNC_PLAN 3.5):
   * a delta is confirmed only when the server lists the cursor it should have reached.
   * @returns {string[]} contacts now needing a whole form
   */
  markPhoneStateSynced(exported, { keyOf = JSON.stringify, serverSeq = null, resync = null } = {}) {
    const needWhole = [];
    if (!exported || typeof exported !== 'object') return needWhole;
    const refused = new Set(Array.isArray(resync) ? resync.filter(id => typeof id === 'string') : []);
    const stated = id => {
      if (!serverSeq || typeof serverSeq !== 'object' || Array.isArray(serverSeq)) return null;
      if (!Object.prototype.hasOwnProperty.call(serverSeq, id)) return null;
      return Number.isInteger(serverSeq[id]) ? serverSeq[id] : null;
    };
    for (const [npcId, entry] of Object.entries(exported)) {
      const meta = this._phoneWire.get(entry);
      if (meta && meta.kind === 'delta') {
        if (!refused.has(npcId) && stated(npcId) === meta.expected) {
          this._phoneAck.set(npcId, meta.ack);
          this._phoneStateSent.set(npcId, meta.key);
        } else {
          // Refused, unlisted or listed at another number: the server did not take it as a delta
          this._phoneNeedsWhole.add(npcId);
          needWhole.push(npcId);
        }
        continue;
      }
      // A whole form, the marker, or an entry this manager did not build
      this._phoneStateSent.set(npcId, meta ? meta.key : keyOf(entry));
      // A flag raised after this form was exported (a thread cleared while it was in flight) stays
      if (!meta || meta.flagGen === undefined || meta.flagGen === this._phoneFlagGen(npcId)) this._phoneNeedsWhole.delete(npcId);
      const cursor = stated(npcId);
      if (meta && meta.ack && cursor !== null && cursor === meta.carried) this._phoneAck.set(npcId, meta.ack);
      else this._phoneAck.delete(npcId);
    }
    return needWhole;
  }

  /**
   * The server refused a delta (phoneResync): send these contacts whole next time. Ids are used as
   * map keys only, and only for contacts this manager has.
   * @returns {string[]} the ids newly flagged
   */
  requirePhoneResync(ids) {
    const added = [];
    if (!Array.isArray(ids)) return added;
    for (const id of ids) {
      if (typeof id !== 'string' || !this.npcs.has(id)) continue;
      if (!this._phoneNeedsWhole.has(id)) added.push(id);
      this._phoneNeedsWhole.add(id);
    }
    return added;
  }

  /** The whole in-memory thread as rows, filtered and mapped as the server's sanitiser would. */
  _phoneRows(npc) {
    return this._phoneRowsFrom(this.conversationHistory.get(npc.id) || []);
  }

  /**
   * True when this phone thread was cut to 150 rows on the server and the page loaded it that way
   * (the phone says so). A thread that passes 150 rows in play still shows every row, so it says
   * nothing until a reload.
   */
  isPhoneThreadPruned(npcId) {
    return this._phonePrunedLoaded.has(npcId) && (this.conversationHistory.get(npcId) || []).length > 0;
  }
  get _phonePruned() { return this.__phonePruned || (this.__phonePruned = new Set()); }
  get _phonePrunedLoaded() { return this.__phonePrunedLoaded || (this.__phonePrunedLoaded = new Set()); }

  // Delta sync state, created on first use so a manager built without the constructor still works
  get _phoneAck() { return this.__phoneAck || (this.__phoneAck = new Map()); }               // npcId -> { acked, base, prefixKey, unread:Set, fields }
  get _phoneNeedsWhole() {
    // ids that must go whole until one is confirmed; every add bumps a per-id counter, so a form's
    // confirmation can tell a flag raised after its export from the one it carried
    if (!this.__phoneNeedsWhole) {
      const gens = new Map();
      const set = new Set();
      const add = set.add.bind(set);
      set.add = id => { gens.set(id, (gens.get(id) || 0) + 1); return add(id); };
      this.__phoneFlagGens = gens;
      this.__phoneNeedsWhole = set;
    }
    return this.__phoneNeedsWhole;
  }
  _phoneFlagGen(id) { return (this._phoneNeedsWhole && this.__phoneFlagGens.get(id)) || 0; }
  get _phoneWire() { return this.__phoneWire || (this.__phoneWire = new WeakMap()); }         // wire entry -> { kind, key, ack, carried }

  /** Filter and map message rows exactly as the server's sanitiser keeps them. */
  _phoneRowsFrom(list) {
    const C = NPCManager;
    return list
      .filter(msg => msg && typeof msg === 'object' && typeof msg.type === 'string' && typeof msg.text === 'string' && msg.text)
      // game.rb drops a line whose type is too long, and a call row whose text is not the plain engine shape
      .filter(msg => C.cpWithin(msg.type, C.MAX_PHONE_TYPE_CHARS))
      .filter(msg => msg.type !== 'call' || C.PHONE_CALL_ROW_TEXT.test(msg.text))
      .map(msg => {
        const copy = {};
        for (const field of C.PHONE_MESSAGE_FIELDS) {
          const value = msg[field];
          if (value === undefined) continue;
          switch (field) {
            case 'type':
              if (typeof value === 'string' && C.cpWithin(value, C.MAX_PHONE_TYPE_CHARS)) copy.type = value;
              break;
            case 'text':
              copy.text = value; // already a string (filter above)
              break;
            case 'timestamp':
            case 'gameTime':
              // Finite only: NaN and Infinity would reach the wire as null
              if (typeof value === 'number' && Number.isFinite(value)) copy[field] = value;
              break;
            case 'callEvent':
              if (typeof value === 'string' && C.PHONE_CALL_EVENTS.includes(value)) copy.callEvent = value;
              break;
            case 'callKnot':
              if (typeof value === 'string' && C.PHONE_CALL_KNOT_FORMAT.test(value)) copy.callKnot = value;
              break;
            case 'callAttempt':
              if (typeof value === 'string' && C.PHONE_CALL_ATTEMPT_FORMAT.test(value)) copy.callAttempt = value;
              break;
            case 'deliveryTags': {
              // clean_phone_delivery_tags: strings within the cap, no control characters but tab and newlines
              if (!Array.isArray(value)) break;
              const tags = value.filter(t => typeof t === 'string' && C.cpWithin(t, C.PHONE_DELIVERY_TAG_MAX_CHARS) &&
                !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(t)).slice(0, C.PHONE_DELIVERY_TAGS_MAX);
              if (tags.length > 0) copy.deliveryTags = tags;
              break;
            }
            default: // read, isBark, timed, preloaded: boolean only
              if (value === true || value === false) copy[field] = value;
          }
        }
        copy.text = C.cpSlice(copy.text, C.PHONE_MESSAGE_MAX_CHARS);
        copy.read = !!msg.read;
        return copy;
      });
  }

  _phoneStateEntry(npc) {
    const C = NPCManager;
    // An exact mirror of sanitize_phone_state_entry (game.rb), so the seed built
    // from the bootstrap matches this export and the thread is not resent on the
    // first sync after a load (SYNC_DELTAS_PLAN 2.1).
    const history = this._phoneRowsFrom((this.conversationHistory.get(npc.id) || [])
      .slice(-C.PHONE_HISTORY_MAX_MESSAGES));
    const storyState = typeof npc.storyState === 'string' &&
      C.utf8ByteLength(npc.storyState) <= C.PHONE_STORY_STATE_MAX_BYTES ? npc.storyState : null;
    // A call in flight or a callback waiting is saved with its contact (plan 2.7, A4)
    const pendingCall = npc.pendingCall && typeof npc.pendingCall === 'object'
      ? JSON.parse(JSON.stringify(npc.pendingCall)) : null;
    // Round-2 pick 13: the thread has lost its oldest rows to the 150-row cap. Mirrors
    // sanitize_phone_state_entry ('pruned' kept only when true and rows remain).
    const allRows = this.conversationHistory.get(npc.id) || [];
    if (allRows.length === 0) { this._phonePruned.delete(npc.id); this._phonePrunedLoaded.delete(npc.id); }
    if (history.length === 0 && !storyState && !pendingCall) return null;
    const entry = { history };
    if (history.length > 0 && (this._phonePruned.has(npc.id) || this._phoneRowsFrom(allRows).length > C.PHONE_HISTORY_MAX_MESSAGES)) {
      this._phonePruned.add(npc.id);
      entry.pruned = true;
    }
    if (pendingCall) entry.pendingCall = pendingCall;
    if (storyState) {
      entry.storyState = storyState;
      // A story position only fits the story it came from (changeStoryPath)
      if (typeof npc.storyPath === 'string' && C.cpWithin(npc.storyPath, C.MAX_PHONE_STORY_PATH_CHARS)) entry.storyPath = npc.storyPath;
    }
    for (const key of ['currentKnot', 'lastEnteredKnot', 'preloadedKnot']) {
      if (typeof npc[key] === 'string' && C.cpWithin(npc[key], C.MAX_PHONE_KNOT_CHARS)) entry[key] = npc[key];
    }
    // A preload's deferred tags and globals run when the thread is first opened;
    // if the player reloads before that, they still have to run
    if (Array.isArray(npc.deferredTags)) {
      const tags = npc.deferredTags.filter(t => typeof t === 'string' && C.cpWithin(t, C.MAX_PHONE_DEFERRED_TAG_CHARS)).slice(0, C.MAX_PHONE_DEFERRED_TAGS);
      if (tags.length > 0) entry.deferredTags = tags;
    }
    if (npc.deferredGlobals && typeof npc.deferredGlobals === 'object') {
      const scalar = v => v === null || ['string', 'number', 'boolean'].includes(typeof v);
      const keyOk = k => typeof k === 'string' && C.cpWithin(k, C.MAX_PHONE_SCALAR_KEY_CHARS);
      const globals = {};
      for (const [k, v] of Object.entries(npc.deferredGlobals)) {
        if (keyOk(k) && scalar(v)) globals[k] = v;
      }
      if (Object.keys(globals).length > 0) {
        entry.deferredGlobals = globals;
        // Each one's value at preload: applied on first open only if still unchanged
        const base = {};
        for (const [k, v] of Object.entries(npc.deferredGlobalsBase || {})) {
          if (k in globals && keyOk(k) && scalar(v)) base[k] = v;
        }
        if (Object.keys(base).length > 0) entry.deferredGlobalsBase = base;
      }
    }
    return entry;
  }

  /**
   * Restore exportPhoneState() output on load (game.js), before the phone can open.
   * Applied now to NPCs already registered, otherwise when registerNPC sees them.
   * @param {Object} saved - { npcId: entry }
   * @param {Object} [opts]
   * @param {Object} [opts.seq] - { npcId: cursor }, the bootstrap's savedPhoneSeq
   * @param {function} [opts.keyOf] - how the seed is serialised for the
   *   "changed since last save" compare (SYNC_DELTAS_PLAN 2.1). Must match the
   *   one exportPhoneState uses; the sync passes stableJson so the jsonb-reordered
   *   saved entry matches the client's export and is not resent.
   */
  restorePhoneState(saved, { keyOf = JSON.stringify, seq = null } = {}) {
    if (!saved || typeof saved !== 'object') return;
    const C = NPCManager;
    for (const [npcId, entry] of Object.entries(saved)) {
      if (!entry || typeof entry !== 'object') continue;
      this._savedPhoneState.set(npcId, entry);
      if (entry.pruned === true) { this._phonePruned.add(npcId); this._phonePrunedLoaded.add(npcId); }
      else { this._phonePruned.delete(npcId); this._phonePrunedLoaded.delete(npcId); }
      // The server holds this already; only send it again once it changes
      this._phoneStateSent.set(npcId, keyOf(entry));
      // Arm deltas for this contact when the server stated a usable cursor for it (savedPhoneSeq):
      // an Integer within bounds and no smaller than the saved thread. Anything else leaves it unarmed.
      this._phoneAck.delete(npcId);
      const cursor = seq && typeof seq === 'object' && Object.prototype.hasOwnProperty.call(seq, npcId) ? seq[npcId] : null;
      const rows = entry.history;
      if (Number.isInteger(cursor) && cursor <= C.PHONE_SEQ_MAX && Array.isArray(rows) && cursor >= rows.length &&
          rows.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
        this._phoneAck.set(npcId, this._phoneAckFor(rows, cursor, cursor - rows.length, entry, keyOf));
      }
      if (this.npcs.has(npcId)) this._applySavedPhoneState(npcId);
    }
    console.log(`📱 Restored saved phone state for ${Object.keys(saved).length} contact(s)`);
  }

  _applySavedPhoneState(npcId) {
    const saved = this._savedPhoneState.get(npcId);
    const npc = this.npcs.get(npcId);
    if (!saved || !npc) return;
    this._savedPhoneState.delete(npcId);

    // This session's own thread wins (nothing to merge into on a fresh load)
    const current = this.conversationHistory.get(npcId) || [];
    if (current.length === 0 && Array.isArray(saved.history)) {
      const history = saved.history
        .filter(msg => msg && typeof msg.text === 'string' && msg.text && typeof msg.type === 'string')
        .map(msg => {
          const copy = {};
          for (const field of NPCManager.PHONE_MESSAGE_FIELDS) {
            if (msg[field] !== undefined) copy[field] = msg[field];
          }
          copy.read = !!msg.read;
          if (copy.callKnot !== undefined && !(typeof copy.callKnot === 'string' && NPCManager.PHONE_CALL_KNOT_FORMAT.test(copy.callKnot))) delete copy.callKnot;
          if (copy.callAttempt !== undefined && !(typeof copy.callAttempt === 'string' && NPCManager.PHONE_CALL_ATTEMPT_FORMAT.test(copy.callAttempt))) delete copy.callAttempt;
          // A preloaded call opening's note tags: plain strings only, as the server keeps them
          if (copy.deliveryTags !== undefined) {
            const tags = Array.isArray(copy.deliveryTags)
              ? copy.deliveryTags.filter(t => typeof t === 'string' && t.length <= NPCManager.PHONE_DELIVERY_TAG_MAX_CHARS)
                  .slice(0, NPCManager.PHONE_DELIVERY_TAGS_MAX)
              : [];
            if (tags.length) copy.deliveryTags = tags; else delete copy.deliveryTags;
          }
          if (typeof copy.timestamp !== 'number') copy.timestamp = Date.now();
          // A thread saved before U3 holds "You: …" lines as the NPC's
          const line = classifyPhoneLine(copy.type, copy.text);
          if (line.type !== copy.type) Object.assign(copy, line, { read: true });
          return copy;
        });
      this.conversationHistory.set(npcId, history);
    }

    if (!npc.storyState && typeof saved.storyState === 'string' &&
        (!saved.storyPath || !npc.storyPath || saved.storyPath === npc.storyPath)) {
      npc.storyState = saved.storyState;
      if (typeof saved.currentKnot === 'string') npc.currentKnot = saved.currentKnot;
      if (typeof saved.lastEnteredKnot === 'string') npc.lastEnteredKnot = saved.lastEnteredKnot;
      if (typeof saved.preloadedKnot === 'string') npc.preloadedKnot = saved.preloadedKnot;
    }
    if (saved.pendingCall && typeof saved.pendingCall === 'object' && !npc.pendingCall) {
      npc.pendingCall = saved.pendingCall;
    }
    // After game_loaded the ringer is waiting for it already (resumePendingCalls)
    if (this._pendingCallsResumed) this._resumeCallState(npc);
    if (Array.isArray(saved.deferredTags) && saved.deferredTags.length > 0) {
      npc.deferredTags = saved.deferredTags.filter(t => typeof t === 'string');
    }
    if (saved.deferredGlobals && typeof saved.deferredGlobals === 'object') {
      npc.deferredGlobals = { ...saved.deferredGlobals };
      if (saved.deferredGlobalsBase && typeof saved.deferredGlobalsBase === 'object') {
        npc.deferredGlobalsBase = { ...saved.deferredGlobalsBase };
      }
    }

    if (typeof window !== 'undefined' && window.updatePhoneBadge && npc.phoneId) {
      try { window.updatePhoneBadge(npc.phoneId); } catch (e) { /* inventory not ready yet */ }
    }
    console.log(`📱 Restored ${npcId}'s phone thread (${(this.conversationHistory.get(npcId) || []).length} message(s))`);
  }

  /**
   * A reload (plan 2.3 row 27), run on game_loaded by the ringer's adapter and for any contact
   * that registers later. A saved pendingCall is the slot `{ forced: [...], live }` (A2a notes).
   * Forced calls ring again through phoneRinger.restore(). A non-forced call that was queued,
   * ringing, held or connected is missed: a row, phone_call_missed after game_loaded, and one
   * "Missed call" toast on any load, a plain reload or the load after a KO Respawn (BE0, 21 Dec:
   * a call lost at a reload was otherwise lost without a word). The resume saves the slot cleared,
   * so the next load shows nothing for it. A callback already saved (state "missed") is handed back
   * to the ringer and never toasts; a missed live call runs its `onMissed` (callback or voicemail).
   */
  resumePendingCalls() {
    this._pendingCallsResumed = true;
    // Only this boot pass toasts; a contact registered later resolves quietly.
    this._bootNotify = true;
    try {
      for (const npc of this.npcs.values()) this._resumeCallState(npc);
      // Each on its own (m1): a throw in one must not stop the other, nor leave the closing scene hold on
      try { this.resumeHeldConversations(); } catch (e) { console.error('❌ resumeHeldConversations failed', e); }
      try { this.resumeForcedScene(); } catch (e) {
        console.error('❌ resumeForcedScene failed', e);
        const held = this._sceneResume;
        if (held && held.state === 'pending') this._sceneResumeReleased(held.rec.npcId, 'its resume threw');
      }
    } finally {
      this._bootNotify = false;
    }
  }

  /** What a reload does for one contact: its saved call slot (row 27), then a thread left inside a call (A5 R1 M1). */
  _resumeCallState(npc) {
    const forcedResumed = this._resumePendingCall(npc);
    if (!forcedResumed) this._resumeMidCallStory(npc);
  }

  /** The knots a ringer call opens on: `call` entries, `ring` mappings and a `ring` timedConversation (never a legacy voiced call). */
  _ringerCallKnots(npc) {
    const knotOf = (path) => String(path || '').split('.')[0];
    const knots = new Set();
    const rings = (v) => !!v && v.ring !== undefined && v.ring !== null && v.ring !== false;
    const timed = npc?.timedConversation;
    if (timed && rings(timed) && timed.targetKnot && timed.videoCall !== true && timed.conversationMode !== 'video-call') knots.add(knotOf(timed.targetKnot));
    for (const m of (Array.isArray(npc?.eventMappings) ? npc.eventMappings : [])) {
      const target = m && (m.targetKnot || m.knot);
      if (m && rings(m) && m.conversationMode === 'phone-chat' && target) knots.add(knotOf(target));
    }
    const entries = npc?.call === undefined || npc?.call === null ? [] : (Array.isArray(npc.call) ? npc.call : [npc.call]);
    for (const e of entries) {
      if (e && typeof e.knot === 'string' && e.knot.trim()) knots.add(knotOf(e.knot.trim()));
    }
    return knots;
  }

  /**
   * Item 7 follow-up: the `ring.callbackWhen` of the ring mapping whose call opens on `knot`, or null.
   * The save writes only { knot, state, onMissed, callLabel } (the format is unchanged), so a callback
   * restored after a reload lost its stale-clear condition. We recover it from the live scenario config
   * by knot, so a stale callback still clears after a reload.
   * @param {Object} npc
   * @param {string} knot
   * @returns {string|null}
   */
  _ringCallbackWhenFor(npc, knot) {
    if (!npc || typeof knot !== 'string' || !knot) return null;
    const knotOf = (p) => String(p || '').split('.')[0];
    const want = knotOf(knot);
    const fromRing = (ring, target) => (ring && typeof ring === 'object'
      && knotOf(target) === want && typeof ring.callbackWhen === 'string' && ring.callbackWhen)
      ? ring.callbackWhen : null;
    for (const m of this._normalizeEventMappings(npc.eventMappings)) {
      if (!m) continue;
      const w = fromRing(m.ring, m.targetKnot || m.knot);
      if (w) return w;
    }
    const t = npc.timedConversation;
    if (t) { const w = fromRing(t.ring, t.targetKnot); if (w) return w; }
    return null;
  }

  /**
   * A call that was dialling, connected or held when the game was saved (incoming or outgoing) leaves the
   * thread on the call's knot and its choices, which would show as silent text. The call is gone after a
   * reload, so the thread goes back to its home knot, as at End (`_resetAfterRingerCall`); the thread's own
   * read-ahead settles on the lines it already shows. A forced call that resumes keeps its place (the
   * caller skips it). An outgoing call cut by a reload leaves no row: the time on the line is not known.
   */
  _resumeMidCallStory(npc) {
    if (!npc || npc._midCallChecked) return;
    npc._midCallChecked = true;
    const knotOf = (path) => String(path || '').split('.')[0];
    const home = knotOf(npc.homeKnot || 'start');
    const current = knotOf(npc.currentKnot);
    if (!current || current === home || !this._ringerCallKnots(npc).has(current)) return;
    npc.currentKnot = home;
    npc.lastEnteredKnot = home;
    if (typeof npc.storyState !== 'string' || !npc.storyState) return;
    Promise.resolve(this._resetStoryToHome(npc)).then(() => {
      try { window.stateSync?.sync?.()?.catch?.(() => {}); } catch (e) { /* the next tick sends it */ }
    }).catch((e) => console.error('[NPCManager] reset after a reload mid-call failed', e));
  }

  /** Move a contact's saved story to its home knot (see PhoneChatConversation.resetToHome). */
  async _resetStoryToHome(npc) {
    const [conversationModule, inkModule] = await Promise.all([
      import('../minigames/phone-chat/phone-chat-conversation.js'),
      import('./ink/ink-engine.js'),
    ]);
    return conversationModule.default.resetToHome(npc, this, new inkModule.default(npc.id));
  }

  _resumePendingCall(npc) {
    const raw = npc?.pendingCall;
    if (!raw || typeof raw !== 'object' || npc._pendingCallResumed) return false;
    const ringer = typeof window !== 'undefined' ? window.phoneRinger : null;
    if (!ringer || typeof ringer.restore !== 'function') return false;
    npc._pendingCallResumed = true;
    // The old single record is one forced entry when forced, else a live one
    const slot = Array.isArray(raw.forced) || raw.live || Array.isArray(raw.voicemails) || raw.callback || Array.isArray(raw.cutAttempts) ? raw
      : (raw.knot ? (raw.disableClose ? { forced: [raw] } : { live: raw }) : {});
    const forced = (Array.isArray(slot.forced) ? slot.forced : []).filter(e => e && typeof e.knot === 'string');
    const live = slot.live && typeof slot.live === 'object' && typeof slot.live.knot === 'string' ? slot.live : null;
    // Voicemails that were still waiting to run (A6 R2 M1), in order, and an older slot's single one in
    // `live` (A6 R1 M1): deliver them now, quietly; their missed rows are already in the thread
    const voicemails = (Array.isArray(slot.voicemails) ? slot.voicemails : [])
      .filter(v => v && typeof v.knot === 'string' && v.knot)
      .map(v => ({ knot: v.knot, withheld: v.withheld === true }));
    const heldVoicemail = !!live && live.state === 'missed' && live.onMissed === 'voicemail'
      && typeof live.voicemailKnot === 'string' && !!live.voicemailKnot;
    if (heldVoicemail) voicemails.push({ knot: live.voicemailKnot, withheld: live.withheld === true });
    const callback = slot.callback && typeof slot.callback === 'object' && typeof slot.callback.knot === 'string' ? slot.callback : null;
    const keepCallback = live && live.state === 'missed' && !heldVoicemail;
    // N1: a onceOnly offer that never rang (saved as queued, e.g. restored by an earlier reload) is not
    // missed: it goes back in the queue, ahead of the other queued ones, so a second reload loses nothing.
    const liveQueuedOnce = !!live && live.state === 'queued' && (live.once === true || live.fresh === true) && !heldVoicemail && !keepCallback;
    npc.pendingCall = null;
    for (const vm of voicemails) {
      Promise.resolve(this.runVoicemail(npc.id, vm.knot, { withheld: vm.withheld, quiet: true })).catch(() => {});
    }
    // Item 7 follow-up: recover each restored callback's callbackWhen from the ring config by knot
    // (the save never carried it), so a stale callback still clears after a reload.
    if (callback) {
      callback.callbackWhen = callback.callbackWhen || this._ringCallbackWhenFor(npc, callback.knot) || undefined;
      ringer.restoreCallback?.(npc.id, callback);
    }
    // R3 m1: the later once callbacks (the head is restored first, below or above), earliest first
    const callbackMore = (Array.isArray(slot.callbackMore) ? slot.callbackMore : [])
      .filter(e => e && typeof e.knot === 'string' && e.knot);
    if (keepCallback && !heldVoicemail) {
      // A callback saved before the reload (state "missed"): the ringer holds it again, as the head
      live.callbackWhen = live.callbackWhen || this._ringCallbackWhenFor(npc, live.knot) || undefined;
      ringer.restoreCallback?.(npc.id, live);
    }
    // Restored before a missed-offline live call, which queues behind them (saved [A, B] + live X -> [A, B, X])
    for (const e of callbackMore) {
      ringer.restoreCallback?.(npc.id, { ...e, once: true, callbackWhen: this._ringCallbackWhenFor(npc, e.knot) || undefined });
    }
    if (heldVoicemail || keepCallback) {
      // handled above
    } else if (live && !liveQueuedOnce) {
      // A call that was on the line saved its id last in `attempts`: the row carries it, so the callback's replay folds it
      const liveIds = live.state === 'connected' && Array.isArray(live.attempts) ? live.attempts : [];
      this.addCallRow(npc.id, 'missed', { withheld: live.withheld === true, attempt: liveIds[liveIds.length - 1] });
      // After game_loaded: mappings on phone_call_missed are all registered by then
      setTimeout(() => {
        this.eventDispatcher?.emit?.(`phone_call_missed:${npc.id}`, { npcId: npc.id, knot: live.knot, reload: true });
      }, 0);
      // onMissed (callback or voicemail) as for any missed call. The boot pass of any load shows one
      // "Missed call" toast (contacts registered later resolve quietly). The ringing or connected call's
      // callbackWhen is recovered from the ring config too, or the callback it leaves
      // would be offered everywhere instead of only where its ring says.
      live.callbackWhen = live.callbackWhen || this._ringCallbackWhenFor(npc, live.knot) || undefined;
      ringer.missedOffline?.(npc.id, live, { notify: this._bootNotify === true });
    }
    // Other onceOnly calls that were waiting behind the live one (their trigger is already saved):
    // ring them again in order. After the callback above, which restoreCallback needs first.
    const queuedOnce = [...(liveQueuedOnce ? [live] : []), ...(Array.isArray(slot.queuedOnce) ? slot.queuedOnce : [])]
      .filter(e => e && typeof e.knot === 'string' && e.knot)
      .map(e => (e.callbackWhen ? e : { ...e, callbackWhen: this._ringCallbackWhenFor(npc, e.knot) || undefined }));
    if (queuedOnce.length) ringer.restoreQueuedOnce?.(npc.id, queuedOnce);
    if (forced.length) {
      const outcome = ringer.restore(npc.id, { forced });
      console.log(`[NPCManager] Restored ${forced.length} forced call(s) for ${npc.id}: ${outcome}`);
    }
    // Cut attempts an authored Call replays (no call of their own: never a missed row); kept by the save below
    if (Array.isArray(slot.cutAttempts)) ringer.restoreCutAttempts?.(npc.id, slot.cutAttempts);
    // The resume changed what the slot holds: save it now so the server's copy is cleared too.
    // Without this a second reload inside the 30 s tick, with an oversized unload flush, would
    // find the old slot and miss the call again (A4 R2 m1)
    ringer.refreshSave?.(npc.id);
    // Only a forced call on the line (not queued) on the knot the thread is on keeps its place (A6 R1 m3)
    const knotOf = (path) => String(path || '').split('.')[0];
    return forced.some((e) => e.state !== 'queued' && knotOf(e.knot) === knotOf(npc.currentKnot));
  }

  // Load timed messages from scenario data
  // timedMessages: [ { npcId, text, triggerTime, phoneId } ]
  loadTimedMessages(timedMessages) {
    if (!Array.isArray(timedMessages)) return;
    
    timedMessages.forEach(msg => {
      this.scheduleTimedMessage(msg);
    });
    
    console.log(`[NPCManager] Loaded ${timedMessages.length} timed messages`);
  }

  /**
   * Clear conversation history for an NPC (useful for testing/debugging)
   * @param {string} npcId - The NPC to reset
   */
  clearNPCHistory(npcId) {
    if (!npcId) {
      console.warn('[NPCManager] clearNPCHistory requires npcId');
      return;
    }
    
    // Clear conversation history
    if (this.conversationHistory.has(npcId)) {
      this._phoneNeedsWhole.add(npcId);
      this.conversationHistory.set(npcId, []);
      console.log(`[NPCManager] Cleared conversation history for ${npcId}`);
    }
    
    // Clear story state from localStorage
    const storyStateKey = `npc_story_state_${npcId}`;
    if (localStorage.getItem(storyStateKey)) {
      localStorage.removeItem(storyStateKey);
      console.log(`[NPCManager] Cleared saved story state for ${npcId}`);
    }
    
    console.log(`✅ Reset NPC: ${npcId}. Start a new conversation to see fresh state.`);
  }

  /**
   * OPTIMIZATION: Clean up event listeners for an NPC
   * Call this when removing an NPC or changing scenes
   */
  unregisterNPC(npcId, { keepTriggers = false } = {}) {
    // A removed fighter's open wind-up and attack token go with it (combat slice 5)
    window.npcCombat?.cancelAttack?.(npcId, 'phase');
    window.npcCombat?.clearHold?.(npcId);
    if (!this.eventDispatcher) return;

    // Remove all event listeners for this NPC
    const listeners = this.eventListeners.get(npcId);
    if (listeners) {
      for (const { pattern, listener } of listeners) {
        this.eventDispatcher.off(pattern, listener);
      }
      this.eventListeners.delete(npcId);
      console.log(`[NPCManager] Cleaned up ${listeners.length} event listeners for ${npcId}`);
    }

    // Clear cached InkEngine
    if (this.inkEngineCache.has(npcId)) {
      this.inkEngineCache.delete(npcId);
      console.log(`[NPCManager] Cleared cached InkEngine for ${npcId}`);
    }

    // Remove NPC from registry
    this.npcs.delete(npcId);
    this._phoneNeedsWhole.add(npcId);
    this.conversationHistory.delete(npcId);
    // Keys are composite (`${npcId}:${eventPattern}:${handlerIndex}`), so a bare
    // delete(npcId) never matched anything — delete every key for this NPC.
    const npcEventPrefix = `${npcId}:`;
    if (!keepTriggers) {
      for (const key of this.triggeredEvents.keys()) {
        if (key.startsWith(npcEventPrefix)) this.triggeredEvents.delete(key);
      }
    }

    console.log(`[NPCManager] Unregistered NPC: ${npcId}`);
  }

  /**
   * OPTIMIZATION: Clean up all NPCs (call on scene change)
   */
  unregisterAllNPCs() {
    const npcIds = Array.from(this.npcs.keys());
    for (const npcId of npcIds) {
      this.unregisterNPC(npcId);
    }
    console.log(`[NPCManager] Cleaned up all NPCs (${npcIds.length} total)`);
  }

  /**
   * Get or create Ink engine for an NPC
   * Fetches story from NPC data and initializes InkEngine
   * @param {string} npcId - NPC ID
   * @returns {Promise<InkEngine|null>} Ink engine instance or null
   */
  async getInkEngine(npcId) {
    try {
      const npc = this.getNPC(npcId);
      if (!npc) {
        console.error(`❌ NPC not found: ${npcId}`);
        return null;
      }

      // Check if already cached
      if (this.inkEngineCache.has(npcId)) {
        console.log(`📖 Using cached InkEngine for ${npcId}`);
        return this.inkEngineCache.get(npcId);
      }

      // Need to load story
      if (!npc.storyPath) {
        console.error(`❌ NPC ${npcId} has no storyPath`);
        return null;
      }

      // Fetch story from cache or network
      let storyJson = this.storyCache.get(npc.storyPath);
      if (!storyJson) {
        // Use Rails API endpoint instead of direct file fetch
        const gameId = window.breakEscapeConfig?.gameId;
        const endpoint = gameId 
          ? `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npcId)}`
          : npc.storyPath;  // Fallback to storyPath if no gameId
        
        console.log(`📚 Fetching story from ${endpoint}`);
        const response = await fetch(endpoint);
        if (!response.ok) {
          throw new Error(`Failed to load story: ${response.statusText}`);
        }
        storyJson = await response.json();
        this.storyCache.set(npc.storyPath, storyJson);
      }

      // Create and cache InkEngine
      const { default: InkEngine } = await import('./ink/ink-engine.js');
      const inkEngine = new InkEngine(npcId);
      inkEngine.loadStory(storyJson);

      // Import npcConversationStateManager for global variable sync
      const { default: npcConversationStateManager } = await import('./npc-conversation-state.js');

      // Discover any global_* variables not in scenario JSON
      npcConversationStateManager.discoverGlobalVariables(inkEngine.story);

      // Sync global variables from window.gameState to story
      npcConversationStateManager.syncGlobalVariablesToStory(inkEngine.story);

      // Observe changes to sync back to window.gameState
      npcConversationStateManager.observeGlobalVariableChanges(inkEngine.story, npcId);

      this.inkEngineCache.set(npcId, inkEngine);

      console.log(`✅ InkEngine initialized for ${npcId}`);
      return inkEngine;
    } catch (error) {
      console.error(`❌ Error getting InkEngine for ${npcId}:`, error);
      return null;
    }
  }

  /**
   * OPTIMIZATION: Destroy InkEngine cache for a specific story
   * Useful when memory is tight or story changed
   */
  clearStoryCache(storyPath) {
    this.storyCache.delete(storyPath);
    this._knotPreloads?.delete(storyPath);
  }

  /**
   * OPTIMIZATION: Clear all caches
   */
  clearAllCaches() {
    this.inkEngineCache.clear();
    this.storyCache.clear();
    this._knotPreloads?.clear();
    console.log(`[NPCManager] Cleared all caches`);
  }

  /**
   * Enable or disable LOS cone visualization for debugging
   * @param {boolean} enable - Whether to show LOS cones
   * @param {Phaser.Scene} scene - Phaser scene for drawing
   * @param {boolean} showAll - Draw every NPC's cone (debug). When false, only
   *   NPCs whose scenario sets los.visualize = true get a cone.
   */
  setLOSVisualization(enable, scene = null, showAll = true) {
    this.losVisualizationEnabled = enable;
    // Once debug mode has asked for every cone, a later per-NPC request must not narrow it
    this.losVisualizeAll = enable && (showAll || this.losVisualizeAll);
    
    if (enable && scene) {
      console.log('👁️ Enabling LOS visualization');
      this._updateLOSVisualizations(scene);
    } else if (!enable) {
      console.log('👁️ Disabling LOS visualization');
      this._clearLOSVisualizations();
    }
  }

  /**
   * Update LOS visualizations for all NPCs in a scene
   * Call this from the game loop (update method) if visualization is enabled
   * @param {Phaser.Scene} scene - Phaser scene for drawing
   */
  updateLOSVisualizations(scene) {
    if (!this.losVisualizationEnabled || !scene) return;
    
    this._updateLOSVisualizations(scene);
  }

  /**
   * Internal: Update or create LOS cone graphics
   */
  _updateLOSVisualizations(scene) {
    // console.log(`🎯 Updating LOS visualizations for ${this.npcs.size} NPCs`);
    let visualizedCount = 0;
    // The player's room, held over a doorway crossing (currentPlayerRoom is null there)
    if (window.currentPlayerRoom) this._losPlayerRoom = window.currentPlayerRoom;
    
    for (const npc of this.npcs.values()) {
      // Only visualize person-type NPCs with LOS config
      if (npc.npcType !== 'person') {
        // console.log(`   Skip "${npc.id}" - not person type (${npc.npcType})`);
        continue;
      }
      
      // Hidden and knocked-out NPCs draw no cone or sight circle (7.1j)
      const suppressed = window.roomDormancy?.isNpcDormant?.(npc.id) === true   // a previewed room draws no cones
        || losVisualSuppressed(npc, window.npcHostileSystem?.isNPCKO?.(npc.id) === true)
        // and NPCs in another room, unless hostile (m06 R5)
        || losVisualOutOfRoom(npc, this._losPlayerRoom, window.npcHostileSystem?.isNPCHostile?.(npc.id) === true);
      // and NPCs whose only lockpick catch can't fire any more (m08 E9) or whose sight challenge
      // its globals rule out for now (m10 hall guards talked past, m03 Terry before the call); not in debug show-all
      const catchSpent = () => !this.losVisualizeAll && losCatchSpent(npc, (mapping, index) =>
        this._mappingWouldFire(npc.id, 'lockpick_used_in_view', this._buildMappingConfig(mapping, index),
          { npcId: npc.id, roomId: npc.roomId, timestamp: Date.now() }),
        window.npcHostileSystem?.isNPCHostile?.(npc.id) === true,
        window.sightChallengeWatcher?.isStoodDown?.(npc) === true);
      if (suppressed || !npc.los || !npc.los.enabled || (!this.losVisualizeAll && npc.los.visualize !== true) || catchSpent()) {
        // console.log(`   Skip "${npc.id}" - hidden or KO, no LOS config, disabled, or not flagged for visualization`);
        if (this.losVisualizations.has(npc.id)) {
          clearLOSCone(this.losVisualizations.get(npc.id));
          this.losVisualizations.delete(npc.id);
        }
        continue;
      }
      
      // console.log(`   Processing "${npc.id}" - has LOS config`, npc.los);
      
      // Remove old visualization
      if (this.losVisualizations.has(npc.id)) {
        // console.log(`   Clearing old visualization for "${npc.id}"`);
        clearLOSCone(this.losVisualizations.get(npc.id));
      }
      
      // Draw new cone (depth is set inside drawLOSCone)
      const graphics = drawLOSCone(scene, npc, npc.los, 0x00ff00, 0.15);
      if (graphics) {
        this.losVisualizations.set(npc.id, graphics);
        // Graphics depth is already set inside drawLOSCone to -999
        // console.log(`   ✅ Created visualization for "${npc.id}"`);
        visualizedCount++;
      } else {
        console.log(`   ❌ Failed to create visualization for "${npc.id}"`);
      }
    }
    
    // console.log(`✅ LOS visualization update complete: ${visualizedCount}/${this.npcs.size} visualized`);
  }

  /**
   * Internal: Clear all LOS visualizations
   */
  _clearLOSVisualizations() {
    for (const graphics of this.losVisualizations.values()) {
      clearLOSCone(graphics);
    }
    this.losVisualizations.clear();
  }

  /**
   * Cleanup: destroy all LOS visualizations and event listeners
   */
  destroy() {
    this._clearLOSVisualizations();
    this.stopTimedMessages();
    for (const npcId of [...new Set([...this._delayedMappings.keys(), ...this._dueMarks.keys(), ...this._reactionTokens.keys()])]) this._cancelDelayedMappings(npcId, { destroying: true });
    this._globalHeld = [];
    this._restoredGlobalHeldPending = [];
    this._globalReleasedTexts.clear();
    this._lastGlobalReleaseAt = this._globalClearedAt = this._globalGatedSince = 0;
    this._earshotWaitBySeq.clear();
    this._earshotLiveByKey.clear();
    clearTimeout(this._scriptedCallTimer);
    this._scriptedCallTimer = null;
    this._scriptedCallQueue = [];
    this._scriptedCall = null;
    
    // Clear all event listeners
    for (const listeners of this.eventListeners.values()) {
      listeners.forEach(({ listener }) => {
        if (this.eventDispatcher && typeof listener === 'function') {
          this.eventDispatcher.off('*', listener);
        }
      });
    }
    this.eventListeners.clear();
    
    console.log('[NPCManager] Destroyed');
  }
}

// Console helper for debugging
if (typeof window !== 'undefined') {
  window.clearNPCHistory = (npcId) => {
    if (!window.npcManager) {
      console.error('NPCManager not available');
      return;
    }
    window.npcManager.clearNPCHistory(npcId);
  };
}
