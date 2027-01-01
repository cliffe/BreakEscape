import { getApiBase, getCsrfToken } from './config.js';

/** How long a /tts request may take (a live Gemini generation is slow, not endless). */
export const TTS_TIMEOUT_MS = 25000;

/**
 * API Client for BreakEscape server communication
 */
export class ApiClient {
  /**
   * GET request
   */
  static async get(endpoint, { signal } = {}) {
    const response = await fetch(`${getApiBase()}${endpoint}`, {
      method: 'GET',
      ...(signal ? { signal } : {}),
      credentials: 'same-origin',
      headers: {
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      const err = new Error(`API Error: ${response.status} ${response.statusText}`);
      err.status = response.status;
      // The refusal's reason, as POST carries it (a switched-off PC answers reason "off", q72)
      err.body = typeof response.json === 'function' ? await response.json().catch(() => null) : null;
      throw err;
    }

    return response.json();
  }

  /**
   * POST request
   */
  static async post(endpoint, data = {}, options = {}) {
    const response = await fetch(`${getApiBase()}${endpoint}`, {
      method: 'POST',
      // an AbortSignal, so a caller can bound the request (npc-reports.js, review R2 m2)
      ...(options && options.signal ? { signal: options.signal } : {}),
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-CSRF-Token': getCsrfToken()
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      const err = new Error(error.error || error.message || `API Error: ${response.status}`);
      // The server answering "no" is not the same as the server being
      // unreachable, and callers must be able to tell them apart. A wrong PIN
      // comes back 422 with a JSON body; without this, every wrong answer was
      // indistinguishable from a dropped connection, so PIN locks reported
      // "Network error", refunded the attempt and never locked out at all.
      err.status = response.status;
      err.body = error;
      throw err;
    }

    return response.json();
  }

  /**
   * PUT request
   */
  static async put(endpoint, data = {}) {
    const response = await fetch(`${getApiBase()}${endpoint}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-CSRF-Token': getCsrfToken()
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      const error = new Error(`API Error: ${response.status}`);
      error.status = response.status;
      throw error;
    }

    return response.json();
  }

  // Get scenario JSON (full scenario data)
  static async getScenario() {
    return this.get('/scenario');
  }

  // Get scenario map (minimal layout metadata for navigation)
  static async getScenarioMap() {
    return this.get('/scenario_map');
  }

  // Get NPC script
  static async getNPCScript(npcId) {
    return this.get(`/ink?npc=${npcId}`);
  }

  // Validate unlock attempt. `extra` carries optional fields for some lock types:
  // { card_ids } for an rfid lock with an access list (access model 4.1).
  // `opts` (S8c second step) is handed to window.lockStep.run and is never posted.
  static async unlock(targetType, targetId, attempt, method, extra = {}, opts = {}) {
    // Stamped at dispatch so a late unlock answer cannot overwrite a newer sync's server writes
    const clientTs = typeof window !== 'undefined' ? window.stateSync?.nextClientTs?.() : undefined;
    const body = {
      ...extra,
      targetType,
      targetId,
      attempt,
      method
    };
    const answer = await this.post('/unlock', body);
    // A lock with a second step answers { success: false, secondStep: true } instead of a
    // verdict: hand over to the lock-step module, which resolves with the FINAL /unlock
    // answer (or rejects with a cancel shaped like a refused post).
    if (answer && answer.secondStep === true) {
      const lockStep = typeof window !== 'undefined' ? window.lockStep : undefined;
      if (lockStep && typeof lockStep.run === 'function') {
        const finalAnswer = await lockStep.run(answer, body, opts);
        // tells unlock-system.js the player passed a pane, however long the first answer took
        // Not enumerable: the answer keeps the server's shape for everything else.
        if (finalAnswer) Object.defineProperty(finalAnswer, 'afterSecondStep', { value: true, configurable: true });
        this._drainRetriesAfterUnlock(finalAnswer);
        this._clearRoomRefusalAfterUnlock(finalAnswer, targetType, targetId);
        return finalAnswer;
      }
      const cancel = new Error('Second step cancelled');
      cancel.status = 403;
      cancel.body = { success: false, reason: 'second_step_cancelled', closedByPlayer: true };
      throw cancel;
    }
    // A door unlock may credit a gate (viaCredential): apply the globals and tasks it wrote
    if (answer && (answer.serverGlobals || answer.serverCompletedTasks || answer.serverMissionConcluded) && typeof window !== 'undefined') {
      window.stateSync?.applyServerWrites?.(answer, clientTs);
    }
    // A flag lock's rewards ride on the answer: a grant_fact reward carries the fact's entry, and a
    // deduction case's grant_facts its `entries` (EQ13; the bootstrap withholds them until earned), so
    // hand them to the shared action executor as the flag station does. Other reward types are not
    // touched here.
    if (answer && Array.isArray(answer.rewards) && typeof window !== 'undefined') {
      const facts = answer.rewards.filter(r => r && (r.type === 'grant_fact' || r.type === 'grant_facts'));
      if (facts.length) {
        try {
          const { applyActions } = await import('./systems/apply-actions.js');
          applyActions(facts, { source: 'flag_reward' });
        } catch (e) { console.error('[ApiClient] could not apply a fact reward:', e); }
      }
    }
    this._drainRetriesAfterUnlock(answer);
    // A door unlock that succeeded opens its room: a speculative load the server refused earlier
    // may ask again (core/rooms.js, systems/room-load-refusals.js)
    this._clearRoomRefusalAfterUnlock(answer, targetType, targetId);
    return answer;
  }

  static _clearRoomRefusalAfterUnlock(answer, targetType, targetId) {
    if (answer && answer.success && targetType === 'door') this.clearRoomRefusal(targetId);
  }

  // The one place a room's speculative-load refusal is forgotten (core/rooms.js, systems/
  // room-load-refusals.js). Every path that opens a room calls this with the room the door leads
  // to: a door unlock (above), the unlock_door action (systems/apply-actions.js), an NPC unlock
  // (systems/npc-game-bridge.js), a propped door (systems/npc-workarounds.js).
  static clearRoomRefusal(...roomIds) {
    if (typeof window === 'undefined') return;
    for (const id of roomIds.flat()) {
      if (!id) continue;
      try { window.clearRoomRefusal?.(id); } catch (e) { /* no rooms module (tests) */ }
    }
  }

  // Server trust S7: an unlock the server accepted can be the evidence a queued, refused task
  // completion was waiting on (a store pick). Re-post the objectives manager's retry queue.
  // Client-only and fire-and-forget; the drain is re-entry guarded and swallows its own errors.
  static _drainRetriesAfterUnlock(answer) {
    if (answer && answer.success && typeof window !== 'undefined') {
      try { void window.objectivesManager?.drainRetryQueue?.(); } catch (_e) { /* never block an unlock */ }
    }
  }

  // Dust a PIN pad with the fingerprint kit (server: PinDust). apply true dusts it now; false
  // only asks what the pad already learnt. Answers { dusted, digits: ['1','7'], hint? }, the
  // PIN's distinct digits sorted, never their order. A refusal throws with err.body.reason.
  static async pinDust(targetType, targetId, apply = true) {
    return this.post('/pin_dust', { targetType, targetId, apply });
  }

  // Record a card the card copier saved (access model 4.2). `source` is
  // { npc_id } (copied in a conversation), { object_id } (a held keycard) or
  // { held_card: true } (a held keycard with no id, named by cardId). `card` is the
  // one display card the server stores for the list (SYNC_DELTAS_PLAN P1), sent only when
  // given. Answers { success, recorded, saved }; recorded is false when the card is not the
  // source's own card, saved false when the display card was not stored.
  static async cloneCard(source, cardId, card = null) {
    return this.post('/clone_card', {
      ...source,
      card_id: cardId,
      ...(card ? { card } : {})
    });
  }

  // Slice 9.2 (ACCESS_MODEL_SLICE_9_2_PLAN.md 9.1): NPC failed and met uses,
  // [{ npc_id, event, need, object_id, missing, rearmed }]. Answers { answers: [...] }.
  static async npcFrustration(reports, options = {}) {
    return this.post('/npc_frustration', { reports }, options);
  }

  // Slice 9.2 (plan 6): a workaround performed or dropped, { npc_id, index, hand, dropped }.
  // A refusal throws with err.status: 403 (no such hand-over), 425 (before the dwell).
  static async npcWorkaround(body) {
    return this.post('/npc_workaround', body);
  }

  // Slice 9.2 C (plan 8.3): an NPC's next social media post, after a met use. Answers
  // { index, post, fact: { id, entry } | null, site, person, done } or { post: null, done }.
  // `objectId`: where the use was, null for the NPC's phone (user decision q33)
  static async feedPost(npcId, objectId = null) {
    // In a deduction case a feed post can earn a cell, whose globals ride on the answer (plan 5.5):
    // applied as /unlock applies them, with a clientTs taken at dispatch, only while the runtime is in.
    const inCase = typeof window !== 'undefined' && !!window.deductionRuntime;
    const clientTs = inCase ? window.stateSync?.nextClientTs?.() : undefined;
    const answer = await this.post('/feed_post', { npc_id: npcId, object_id: typeof objectId === 'string' ? objectId : null });
    if (inCase && answer && (answer.serverGlobals || answer.serverCompletedTasks || answer.serverMissionConcluded)) {
      window.stateSync?.applyServerWrites?.(answer, clientTs);
    }
    return answer;
  }

  // Sign in at a sign-in PC (access model 5.3, 6). `fields` is { username, password }
  // (the claim of step 9 sends { claim: "owner", globals } instead). A remote sign-in
  // (slice 9.3a, 4.4) adds { foothold: <footholdId> }; the server then checks the host is
  // reachable through that foothold instead of at the keyboard. Answers
  // { success, npcId, username, displayName, via } (a remote one adds remote, footholdId
  // and host); a refusal throws with err.status (422) and err.body { message,
  // attemptsLeft, lockedOut?, notPermitted?, remoteBlocked? }.
  // K4: { from: <source pcId> } names a desktop route instead (one route at a time).
  static async login(pcId, fields = {}) {
    const { foothold, from, ...rest } = fields || {};
    const route = foothold ? { foothold } : (typeof from === 'string' && from ? { from } : {});
    return this.post('/login', { ...rest, ...route, pc_id: pcId });
  }

  // A POST whose answer may carry server-written globals (EH1 held-item flags): applied as
  // /unlock applies them, with a clientTs taken at dispatch.
  static async _postApplyingWrites(endpoint, data) {
    const clientTs = typeof window !== 'undefined' ? window.stateSync?.nextClientTs?.() : undefined;
    const answer = await this.post(endpoint, data);
    if (answer && (answer.serverGlobals || answer.serverCompletedTasks || answer.serverMissionConcluded) && typeof window !== 'undefined') {
      window.stateSync?.applyServerWrites?.(answer, clientTs);
    }
    return answer;
  }

  // Networks (slice 9.3a, ACCESS_MODEL_SLICE_9_3_PLAN.md section 5). Only
  // systems/network-links.js calls these three.
  //
  // Plant a rogue device in a jack. Answers { success, foothold, first, added, removed }
  // (or { success, already: true, ... } when a device is in that jack already); a
  // refusal throws with err.status (404 no jack, 403 reason "unreachable", 422 reason
  // "no_device") and err.body. `delta: true` opts into the added/removed inventory delta
  // (sync deltas P2); an old tab that omits it still gets the whole-inventory echo.
  static async networkPlant(jackId, deviceId = null) {
    return this._postApplyingWrites('/network/plant', { jack_id: jackId, delta: true, ...(deviceId ? { device_id: deviceId } : {}) });
  }

  // Take the device back out of a jack. Answers { success, endedPcIds, added, removed }; a
  // refusal throws (422 reason "not_planted", 403 reason "unreachable", 404).
  static async networkUnplug(jackId) {
    return this._postApplyingWrites('/network/unplug', { jack_id: jackId, delta: true });
  }

  // A device in a PC (not a jack) grants a foothold (slice 9.3b sub-slice I). `shape` is
  // 'dropped' (an NPC uses a dropped device) or 'session' (a BadUSB the player plugs into a
  // PC they hold a session on); `path` names the declared action when a PC has several.
  // Answers { success, foothold, first, consumedId, added, removed } (or
  // { success, already: true, ... }); a refusal throws (404 reason "no_action", 422 reason
  // "not_ready" or "usb_refused"). `delta: true` opts into the added/removed delta (P2).
  static async networkImplant(pcId, shape, path = null) {
    return this._postApplyingWrites('/network/implant', { pc_id: pcId, shape, delta: true, ...(path ? { path } : {}) });
  }

  // Join an in-game Wi-Fi network through an access point (slice 9.3b sub-slice W, 5.3).
  // The key is compared on the server; an open network sends no key. Answers
  // { success, foothold, first, added, removed } (or { success, already: true, ... } when the
  // network is already joined); a refusal throws with err.status (404 no access point,
  // 403 reason "unreachable", 422 reason "wrong_key") and err.body. The key is never echoed.
  // `delta: true` opts into the added/removed delta (P2).
  static async networkJoin(apId, key = null) {
    return this._postApplyingWrites('/network/join', { ap_id: apId, delta: true, ...(key != null ? { key } : {}) });
  }

  // The ops loop's one route, for its two moves (ops core plan 6): a sweep sends `networkId`, a
  // host scan sends `hostId`, never both. `footholdId` is the link the view is open on. Answers
  // { success, network: { id, swept, hosts } } or { success, host } (an `already` repeat carries the
  // same fields); a refusal throws with err.status (400, 403, 404, 422) and err.body
  // { success: false, reason }. No retry: one press is one request.
  static async networkScan(footholdId, { networkId = null, hostId = null } = {}) {
    return this.post('/network/scan', {
      foothold: footholdId,
      ...(networkId != null ? { network_id: networkId } : {}),
      ...(hostId != null ? { host_id: hostId } : {})
    });
  }

  // Check a service (ops core plan 6): `hostId` and `service` name the tile. Answers
  // { success, already?, hostId, service, findings: [...] }; a refusal throws with err.status
  // (400, 403, 404) and err.body { success: false, reason }. No retry: one press is one request.
  static async networkCheck(footholdId, { hostId, service } = {}) {
    return this.post('/network/check', { foothold: footholdId, host_id: hostId, service });
  }

  // Confirm a finding (ops core plan 6): `findingId` is the built id, never the alias. Answers
  // { success, already?, finding } (a confirmed finding carries needs[]); a refusal throws with
  // err.status (400, 403, 404) and err.body { success: false, reason }. No retry.
  // A finding on the machine the player is signed in to (`local: true`) sends `pc` and no foothold.
  static async networkConfirm(footholdId, { findingId, pc = null } = {}) {
    return this.post('/network/confirm', { ...(pc ? { pc } : { foothold: footholdId }), finding_id: findingId });
  }

  // Use a technique card on a finding (ops core plan 6): `findingId` is the built id and `itemId`
  // the held card's item id (the `itemId` of the `techniques` entry), never the registry key.
  // Answers { success, already?, grant: 'session' | 'credential' | 'record', session?, endedPcIds?,
  // keyringChanged? }; a refusal throws with err.status (400, 403, 404, 422) and err.body
  // { success: false, reason, need? }. No retry.
  // `pc` works as in networkConfirm.
  static async networkTechnique(footholdId, { findingId, itemId, pc = null } = {}) {
    return this.post('/network/technique', { ...(pc ? { pc } : { foothold: footholdId }), finding_id: findingId, item_id: itemId });
  }

  // Look round a PC the player holds a session at: `via` is one look or a list of them (sudo, cron,
  // perms, config). Answers { success, looked, findings, keyringChanged? }; a look that finds nothing
  // answers the same as a clean machine. A refusal throws with err.status (400, 404). No retry.
  static async networkLook(pc, via, { hint = null } = {}) {
    return this.post('/network/look', { pc, via, ...(hint ? { hint } : {}) });
  }

  // What a foothold reaches: { footholds: [{ id, via, name, network, hosts }] }, every
  // held foothold, or only `footholdId` when given (404 when it is not held).
  // `hint` (a finding id) is the "Need a hint?" press of an "ask" scenario.
  static async network(footholdId = null, { hint = null } = {}) {
    const query = [['foothold', footholdId], ['hint', hint]].filter(([, v]) => v)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    return this.get(query ? `/network?${query}` : '/network');
  }

  // A Mythos hint at a locked door or object (systems/mythos-hints.js). `kind` is 'door' (id: the
  // locked room's id) or 'object' (id: the object's id). Without `buy` it is the free quote:
  // { success, cost: 0|100, bought, line?, more? } (line only when cost is 0). With `buy`:
  // { success, line, charged, more }; `charged` true means the page takes the price from the wallet.
  // 404 when the mission has no assistant. No retry: one press is one request.
  static async mythosHint(kind, id, { buy = false } = {}) {
    return this.post('/mythos/hint', { kind, id, buy: buy === true });
  }

  // The hearsay note for a case-board post Mythos has read. One press, one request, no retry.
  // `options.signal` bounds the wait; asking again for the same post gets the same note.
  static async mythosClue(person, post, launcher = null, options = {}) {
    return this.post('/mythos/clue', launcher ? { person, post, launcher } : { person, post }, options);
  }

  // Mythos reads unread mail on a held machine ({ host }) or an opened account ({ account }). Without
  // `message` it is the quote { count, cost, messages }; with it, one read { read, message, charged, facts }.
  // A refusal is { read: false, facts: {} }. One call, one request, no retry; `options.signal` bounds the wait.
  static async mythosRead({ host, account, message } = {}, options = {}) {
    const body = typeof host === 'string' ? { host } : { account };
    if (typeof message === 'string' && message) body.message = message;
    return this.post('/mythos/read', body, options);
  }

  // End the session at a sign-in PC. Answers { success: true }.
  static async logout(pcId) {
    return this.post('/logout', { pc_id: pcId });
  }

  // Lock the held session at a sign-in PC (UI slice 6): it stays held, but a sign-in (the same
  // password check) is needed to use it again. Only the holder can lock; a PC with no held
  // session throws (422). Answers the delta { success: true, pcId, locked: true }; `locked` is
  // never sent back as state.
  static async lockSession(pcId) {
    return this.post('/lock_session', { pc_id: pcId });
  }

  // The account tiles for a sign-in PC's loginPicker, refreshed each time its sign-in
  // screen opens: { pc_id, loginAccounts: [{ username, displayName, portrait, avatar }] },
  // plus postitNote ("<username> / <password>") when the owner writes the password down
  // (slice 9.1, 5.3). Sent no-store; never asked for a PC the player is not at.
  //
  // A remote sign-in screen passes { foothold }: the request names the foothold the player
  // reached the PC through (credential keyring K0, plan 5.2), so the server answers from
  // Game#remote_login_accounts (the PC's own tiles under remoteScreen "tiles", never the
  // post-it) instead of the keyboard branch. Additive: with no foothold the URL is unchanged.
  static async loginAccounts(pcId, { foothold, from } = {}) {
    let url = `/login_accounts?pc_id=${encodeURIComponent(pcId)}`;
    if (foothold !== undefined && foothold !== null && foothold !== '') {
      url += `&foothold=${encodeURIComponent(foothold)}`;
    } else if (typeof from === 'string' && from) {
      // K4: a sign-in screen reached from another desktop
      url += `&from=${encodeURIComponent(from)}`;
    }
    return this.get(url);
  }

  // The player's earned credentials (credential keyring K3a, plan 6.2), asked only in a
  // scenario that declares credentials (window.gameScenario.credentialsDeclared). pc_id and
  // foothold name the screen being drawn, so each entry carries forThisPc and accepted; rev
  // asks for { rev, unchanged: true } when nothing changed since that answer.
  static async keyring(pcId = null, { foothold, from, rev, signal } = {}) {
    const params = [];
    if (pcId) params.push(`pc_id=${encodeURIComponent(pcId)}`);
    if (foothold !== undefined && foothold !== null && foothold !== '') params.push(`foothold=${encodeURIComponent(foothold)}`);
    else if (typeof from === 'string' && from) params.push(`from=${encodeURIComponent(from)}`);
    if (rev) params.push(`rev=${encodeURIComponent(rev)}`);
    return this.get(`/keyring${params.length ? `?${params.join('&')}` : ''}`, { signal });
  }

  // The rows of an in-game log terminal (ops log plan 5.2, 6): GET /log_rows. The answer is
  // { rev, title, rows } or { rev, unchanged: true } when rev still matches; any refusal throws
  // (err.status). foothold, from or relay is the route the screen was reached by, as for keyring;
  // relay is sent as relay=1 and only when true.
  static async logRows(objectId, { foothold, from, relay, rev, signal } = {}) {
    const params = [`object_id=${encodeURIComponent(objectId)}`];
    if (rev) params.push(`rev=${encodeURIComponent(rev)}`);
    if (foothold !== undefined && foothold !== null && foothold !== '') params.push(`foothold=${encodeURIComponent(foothold)}`);
    else if (typeof from === 'string' && from) params.push(`from=${encodeURIComponent(from)}`);
    else if (relay === true) params.push('relay=1');
    return this.get(`/log_rows?${params.join('&')}`, { signal });
  }

  // Records that a log source's rows were served (personal quests, slice 2): POST /log_read. The body
  // names the reader and, as for logRows, the route the screen was reached by. The server repeats
  // every check GET /log_rows makes and writes the source id once; any refusal throws (err.status).
  static async logRead(objectId, { foothold, from, relay, signal } = {}) {
    const body = { object_id: objectId };
    if (foothold !== undefined && foothold !== null && foothold !== '') body.foothold = foothold;
    else if (typeof from === 'string' && from) body.from = from;
    else if (relay === true) body.relay = 1;
    return this.post('/log_read', body, signal ? { signal } : {});
  }

  // Writes one authored event row of a declared log source (PLAN_V): POST /log_row. The body carries two
  // ids and nothing else; every value in the row comes from the scenario on the server. Answers
  // { success, stored }; a refusal throws (err.status).
  static async logRow(logSource, row) {
    return this.post('/log_row', { log_source: logSource, row });
  }

  // Sign in with a keyring credential (keyring K2, plan 7): POST /login { pc_id, credential }
  // with the screen's route. Never sends relay: false. Answers as login() with kind and label;
  // a refusal throws with err.status and err.body (wrongPc, kindRefused, notPermitted,
  // lockedOut, ended, remoteBlocked, or the generic message).
  static async loginWithCredential(pcId, credential, { foothold, relay, from } = {}) {
    // K3c: the relay route is relay: true, and only when asked; one route at a time.
    // K4: { from: <source pcId> } is the desktop route.
    let route = {};
    if (relay === true) route = { relay: true };
    else if (foothold) route = { foothold };
    else if (typeof from === 'string' && from) route = { from };
    return this.post('/login', { pc_id: pcId, credential, ...route });
  }

  /**
   * Request TTS audio for NPC dialogue
   * @param {string} npcId - NPC identifier
   * @param {string} text - Dialogue text to synthesize
   * @returns {Promise<Blob|null>} Audio blob or null on failure
   */
  static async getTTS(npcId, text, delivery = null) {
    try {
      // delivery: the line's #delivery: note (tts-delivery.js), sent only when there is one,
      // so an untagged line's request is unchanged
      const body = { npc_id: npcId, text: text };
      if (delivery) body.delivery = delivery;
      // A generation that never answers must not hold a line's text back: after TTS_TIMEOUT_MS
      // the request is dropped (null), and a caller (the terminal typeout) goes on silently
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), TTS_TIMEOUT_MS) : null;
      try {
      const response = await fetch(`${getApiBase()}/tts`, {
        method: 'POST',
        ...(controller ? { signal: controller.signal } : {}),
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': getCsrfToken()
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        console.warn(`[TTS] API error: ${response.status}`);
        return null;
      }

      const blob = await response.blob();
      // A clip with its speaker's voice FX already in it (tools/voice_fx/bake.py): the
      // TTSManager plays it without the run-time FX, so the FX is not applied twice
      const baked = response.headers.get('X-Voice-FX-Baked');
      if (baked) blob.voiceFxBaked = baked;
      return blob;
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (error) {
      console.warn('[TTS] Request failed:', error.message);
      return null;
    }
  }
}

// Export for global access
window.ApiClient = ApiClient;
