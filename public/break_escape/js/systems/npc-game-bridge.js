/**
 * NPC Game Bridge
 * 
 * Provides a safe API for NPCs to influence game state through Ink stories.
 * NPCs can unlock doors, give items, set objectives, reveal secrets, and more.
 * 
 * This bridge is the primary interface between NPC dialogue (Ink) and game mechanics.
 */

import { isGone } from '../utils/phaser-alive.js';
import { deferredReadAction, handedNoteWording, markPendingRead } from '../utils/note-read-on-open.js';

/**
 * Every door sprite, in any loaded room, that leads to a room (the bridge's own lookup, also
 * used to write a door's NPC opener onto each of them: S8c).
 * @param {string} roomId - Room ID to find doors for
 * @returns {Array} Array of door sprites
 */
export function findAllDoorSpritesForRoom(roomId) {
    if (!window.rooms) return [];

    const doors = [];

    // Iterate through all rooms to find doors leading to the target room
    Object.keys(window.rooms).forEach(sourceRoomId => {
        const room = window.rooms[sourceRoomId];
        if (room.doorSprites && Array.isArray(room.doorSprites)) {
            const matchingDoors = room.doorSprites.filter(doorSprite =>
                doorSprite.doorProperties &&
                doorSprite.doorProperties.connectedRoom === roomId
            );
            doors.push(...matchingDoors);
        }
    });

    return doors;
}

// NPC item entries whose give is awaiting the server (server trust S9 R3 m2: a second ask for the same
// entry used to add a second copy, then splice the next item by a stale index).
const _givesInFlight = new WeakSet();

/** True while a give of this NPC entry is awaiting the server (the KO drop leaves such entries alone). */
export function isGiveInFlight(item) {
  return !!item && _givesInFlight.has(item);
}

export class NPCGameBridge {
  constructor() {
    this.actionLog = [];
    this.maxLogSize = 100;
  }

  /**
   * Put a notes item an NPC handed over into the notepad and fire its onRead,
   * matching what interactions.js does when a note is read in the world.
   */
  _receiveNote(item) {
    const wording = handedNoteWording(item);
    const text = wording.text || wording.observations;
    // readOnOpen: the onRead waits until the player first opens the note in the notes minigame
    let deferred = false;
    let toasted = false;
    // addToNotes:false: a tray item, not a Notepad page (the pickup toast says it was received)
    if (text && window.addNote && item.addToNotes !== false) {
      const body = wording.observations && wording.text ? `${wording.text}\n\nObservation: ${wording.observations}` : text;
      const added = window.addNote(item.name || 'Note', body, !!item.important, item.noticeStyle);
      if (added && item.noObservations === true) added.noObservations = true;
      const deferredVars = deferredReadAction(item);
      if (deferredVars) deferred = markPendingRead(added, deferredVars) || added?.read === true;
      // addNote returns the existing note (marked read) for a duplicate: toast only a new one
      if (added && added.read !== true && window.gameAlert) {
        window.gameAlert(`Added "${item.name}" to your notes.`, 'info', 'Note Added', 3000);
        toasted = true;
      }
    }

    const readAction = item.onRead || item.onPickup;
    if (!deferred && readAction?.setVariable && window.gameState?.globalVariables) {
      // Every key is written before any is announced: jsonb sorts the keys, so a row
      // on one key must already see the others.
      const announce = [];
      Object.entries(readAction.setVariable).forEach(([varName, value]) => {
        const oldValue = window.gameState.globalVariables[varName];
        window.gameState.globalVariables[varName] = value;
        window.npcConversationStateManager?.broadcastGlobalVariableChange(varName, value, null);
        announce.push({ name: varName, value, oldValue });
      });
      // A key a listener has since changed is skipped: that write announced itself.
      announce.forEach(data => {
          if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
      });
    }

    window.eventDispatcher?.emit(`item_picked_up:${item.type}`, {
      itemType: item.type,
      itemName: item.name,
      itemId: item.id,
      lockRef: item.opens_lock ?? item.key_id,
      collectionGroup: item.collection_group || null,
      roomId: window.currentPlayerRoom
    });
    return toasted;
  }

  /**
   * Log an action for debugging and auditing
   */
  _logAction(action, params, result) {
    this.actionLog.push({
      timestamp: Date.now(),
      action,
      params,
      result,
      success: result.success !== false
    });
    
    // Keep log size manageable
    if (this.actionLog.length > this.maxLogSize) {
      this.actionLog.shift();
    }
    
    console.log(`🔗 [NPC Game Bridge] ${action}:`, params, '→', result);
  }

    /**
     * Unlock a door to a specific room
     * Calls server API to validate NPC unlock permission, then updates door sprites
     * @param {string} roomId - The ID of the room to unlock
     * @param {string|null} [npcIdOverride] - the NPC to unlock as, when no conversation
     *   is open (an eventMapping's unlockDoor); defaults to the conversation's NPC
     * @param {{quiet?: boolean, quietIfRepeat?: boolean}} [opts] - quiet: the door_unlocked_by_npc
     *   event is not emitted. quietIfRepeat: not emitted when this page already announced this
     *   NPC's unlock of the room, or when the server answers alreadyUnlocked and this page had not
     *   sent that unlock before (the run held the room from an earlier page: a reload or a second
     *   device; E-Gate R2 M2). A retry of this page's own unlock whose answer was lost, or whose
     *   room then failed to load, is not a repeat and still announces (E-Gate R3 m1). The result
     *   carries alreadyUnlocked and repeat (alreadyUnlocked from an earlier page) either way.
     * @returns {Promise<Object>} Result object with success status
     */
    async unlockDoor(roomId, npcIdOverride = null, opts = null) {
        if (!roomId) {
            const result = { success: false, error: 'No roomId provided' };
            this._logAction('unlockDoor', { roomId }, result);
            return result;
        }

        console.log(`🔓 NPCGameBridge: Attempting to unlock door to ${roomId}`);
        
        // Get the current NPC ID from conversation context (or the mapping's NPC)
        const npcId = npcIdOverride || window.currentConversationNPCId;
        if (!npcId) {
            const result = { success: false, error: 'No NPC context available for unlock' };
            this._logAction('unlockDoor', { roomId, npcId }, result);
            return result;
        }

        // Call server API to validate NPC unlock permission
        const apiClient = window.ApiClient || window.APIClient;
        const gameId = window.breakEscapeConfig?.gameId;

        if (!apiClient || !gameId) {
            console.error('ApiClient or gameId not available for NPC unlock');
            const result = { success: false, error: 'API client not available' };
            this._logAction('unlockDoor', { roomId, npcId }, result);
            return result;
        }

        try {
            console.log(`� Calling server to validate NPC unlock: npcId=${npcId}, roomId=${roomId}`);
            // This page's memory of NPC unlocks (E-Gate R3 m1): sent before the call, so a lost
            // answer still counts as this page's own attempt on the retry.
            // Accepted edge (E-Gate R1 m3): a request lost before it reached the server also counts as
            // sent, so on a reloaded page one announcement can repeat. Not worth more state.
            this._npcUnlockSent ||= new Set();
            this._npcUnlockAnnounced ||= new Set();
            const unlockKey = `${npcId}|${roomId}`;
            const sentBefore = this._npcUnlockSent.has(unlockKey);
            this._npcUnlockSent.add(unlockKey);
            // reportRepeat asks the server for alreadyUnlocked; only the repeat-quiet caller sends it, so
            // every other NPC door unlock keeps the answer it always had.
            const response = opts?.quietIfRepeat
                ? await apiClient.unlock('door', roomId, npcId, 'npc', { reportRepeat: true })
                : await apiClient.unlock('door', roomId, npcId, 'npc');

            if (response.success) {
                console.log(`✅ Server validated NPC unlock: ${npcId} can unlock ${roomId}`);
                
                // An own room (gate.ownRoom) the player has not earned: the NPC opening it lets
                // only the NPC in, so nothing is recorded as unlocked on this page
                const ownShut = !!window.doorGates?.isOwnRoom?.(roomId) && !window.doorGates?.isEarned?.(roomId);
                // Update door sprites that lead to this room
                const doorSprites = ownShut ? [] : this._findAllDoorSpritesForRoom(roomId);
                if (doorSprites.length > 0) {
                    console.log(`🚪 Found ${doorSprites.length} door sprite(s) to update`);
                    doorSprites.forEach(doorSprite => {
                        if (doorSprite.doorProperties) {
                            doorSprite.doorProperties.locked = false;
                            console.log(`✅ Unlocked door sprite to ${roomId}`);
                        }
                    });
                }

                // Update scenario and runtime data
                if (!ownShut && window.gameScenario && window.gameScenario.rooms && window.gameScenario.rooms[roomId]) {
                    window.gameScenario.rooms[roomId].locked = false;
                    console.log(`🔓 Unlocked room ${roomId} in gameScenario`);
                }

                if (!ownShut && window.rooms && window.rooms[roomId]) {
                    window.rooms[roomId].locked = false;
                    console.log(`🔓 Unlocked room ${roomId} in runtime rooms`);
                }

                // apiClient.unlock above already cleared the room's load-refusal memo

                // Emit event
                const repeat = response.alreadyUnlocked === true && !sentBefore;
                const quietNow = opts?.quiet ||
                    (opts?.quietIfRepeat && (repeat || this._npcUnlockAnnounced.has(unlockKey)));
                if (window.eventDispatcher && !quietNow) {
                    this._npcUnlockAnnounced.add(unlockKey);
                    window.eventDispatcher.emit('door_unlocked_by_npc', { 
                        roomId,
                        npcId,
                        source: 'npc'
                    });
                }

                const result = { 
                    success: true, 
                    roomId,
                    npcId,
                    doorSpritesUpdated: doorSprites.length,
                    alreadyUnlocked: response.alreadyUnlocked === true,
                    repeat,
                    message: `Door to ${roomId} unlocked by ${npcId}`
                };
                this._logAction('unlockDoor', { roomId, npcId }, result);
                return result;
            } else {
                console.error('Server denied NPC unlock:', response);
                const result = { 
                    success: false, 
                    error: response.error || 'NPC does not have permission to unlock this door',
                    roomId,
                    npcId
                };
                this._logAction('unlockDoor', { roomId, npcId }, result);
                return result;
            }
        } catch (error) {
            // A second step the player closed, or that was denied or timed out: not a failure to
            // report. A denial or an expiry gets the reject tone and "Not approved." once, here (the
            // callers below show nothing); the player's own X gets nothing (S8c)
            if (error?.body?.reason === 'second_step_cancelled') {
                try { window.lockStep?.cancelFeedback?.(error); } catch (e) { /* feedback must not break the door */ }
                const result = { success: false, secondStepCancelled: true, roomId, npcId };
                this._logAction('unlockDoor', { roomId, npcId }, result);
                return result;
            }
            console.error('Error calling server for NPC unlock:', error);
            const result = {
                success: false,
                error: error.message,
                roomId,
                npcId
            };
            this._logAction('unlockDoor', { roomId, npcId }, result);
            return result;
        }
    }

    /**
     * Find all door sprites leading to a specific room (helper method)
     * @param {string} roomId - Room ID to find doors for
     * @returns {Array} Array of door sprites
     * @private
     */
    _findAllDoorSpritesForRoom(roomId) {
        return findAllDoorSpritesForRoom(roomId);
    }

  /**
   * The one retry of a refused give (server trust S8): after the KO POSTs in flight
   * (npc-hostile.js pendingKoSyncs) and one state sync (the hostility record) settle.
   * @private
   */
  async _retryGiveAfterKoSync(tempSprite) {
    try {
      const pending = window.npcHostileSystem?.pendingKoSyncs?.() || [];
      if (pending.length) await Promise.allSettled(pending);
    } catch (e) { /* nothing pending */ }
    try {
      await window.stateSync?.sync?.();
    } catch (e) { /* the retry still runs */ }
    // Quiet as well: the bridge's own "Try asking again" is the only alert (review R1 m3).
    tempSprite._quietRefusal = true;
    try {
      return await window.addToInventory(tempSprite);
    } finally {
      delete tempSprite._quietRefusal;
    }
  }

  /** Instance form of isGiveInFlight, for modules that reach the bridge through window.NPCGameBridge. */
  isGiveInFlight(item) {
    return isGiveInFlight(item);
  }

  /**
   * Give an item from NPC's inventory to the player immediately
   * @param {string} npcId - NPC identifier
   * @param {string} itemType - Type of item to give (optional - gives first if null)
   * @returns {Object} Result with success status
   */
  async giveItem(npcId, itemType = null, itemSelector = null) {
    if (!npcId) {
      const result = { success: false, error: 'No npcId provided' };
      this._logAction('giveItem', { npcId, itemType }, result);
      return result;
    }

    // Get NPC from manager
    const npc = window.npcManager?.getNPC(npcId);
    if (!npc) {
      const result = { success: false, error: `NPC ${npcId} not found` };
      this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
      return result;
    }

    if (!npc.itemsHeld || npc.itemsHeld.length === 0) {
      const result = { success: false, error: `NPC ${npcId} has no items to give` };
      this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
      return result;
    }

    // Find item in NPC's inventory
    let itemIndex = -1;
    if (itemType) {
      // Find the first item matching type and, if provided, selector.
      itemIndex = npc.itemsHeld.findIndex(item => {
        if (_givesInFlight.has(item)) {
          return false; // already on its way to the player: a second ask must not hand out a copy
        }
        if (item.type !== itemType) {
          return false;
        }

        if (!itemSelector) {
          return true;
        }

        const selector = itemSelector.toLowerCase();
        // opens_lock is the lock this item opens; key_id is its pre-rename name,
        // kept so a mission started before the rename still resolves its selectors.
        return [item.id, item.opens_lock, item.key_id, item.name].some(value =>
          value && String(value).toLowerCase() === selector
        );
      });
      if (itemIndex === -1) {
        if (npc.itemsHeld.some(item => _givesInFlight.has(item) && item.type === itemType)) {
          const result = { success: false, inFlight: true, error: `${itemType} from ${npcId} is already being given` };
          this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
          return result;
        }
        const result = { success: false, error: `NPC ${npcId} doesn't have ${itemType}${itemSelector ? ` (${itemSelector})` : ''}` };
        this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
        return result;
      }
    } else {
      // Give first item that is not already being given
      itemIndex = npc.itemsHeld.findIndex(item => !_givesInFlight.has(item));
      if (itemIndex === -1) {
        const result = { success: false, inFlight: true, error: `Items from ${npcId} are already being given` };
        this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
        return result;
      }
    }

    const item = npc.itemsHeld[itemIndex];

    if (!window.addToInventory) {
      const result = { success: false, error: 'Inventory system not available' };
      this._logAction('giveItem', { npcId, itemType }, result);
      return result;
    }

    // Mark this entry as in flight until the server has answered (released in the finally below).
    _givesInFlight.add(item);
    let notDelivered = false;
    let redropDone = false;
    let delivered = false; // set once the server has accepted; a later throw (sound, toast, note) is not a failed give
    try {
      // Create sprite using container pattern
      const tempSprite = {
        scenarioData: item,
        name: item.type,
        objectId: `npc_gift_${npcId}_${item.type}_${Date.now()}`,
        sourceNpcId: npcId, // lets the server look in this NPC's itemsHeld first
        texture: { key: (typeof item.sprite === 'string' && item.sprite) || item.type }
      };

      // Await addToInventory so server inventory is confirmed before removing from NPC.
      // This prevents the race condition where validate_unlock is called before the
      // inventory POST /inventory request completes, causing a spurious 422.
      tempSprite._quietRefusal = true;
      // A notes gift runs its own onRead and item_picked_up below (_receiveNote); the tray slot of a kept one adds neither
      if (/^notes\d*$/.test(item.type)) tempSprite._noteHandled = true;
      let addResult = await window.addToInventory(tempSprite);
      delete tempSprite._quietRefusal;
      // Server trust S8: a give gated on a KO (giveRequires) can reach the server before the KO
      // record, because damageNPC does not await its KO POST before npc_ko fires the relay knot.
      // Once refused, wait for every KO POST in flight and one state sync, then ask once more.
      // A forged give fails twice and learns nothing new.
      // Only a server refusal of a gated entry is worth a retry (review R1 m2): a network error, a
      // failure after the server accepted, or an ungated item fails as it always did.
      if (addResult && !addResult.ok && addResult.reason === 'rejected' && item.giveRequires) {
        addResult = await this._retryGiveAfterKoSync(tempSprite);
      }

      // Only the NPC still holds this item, so if it did not reach the
      // inventory it must stay with the NPC. Splicing regardless is what made
      // a refused give_item destroy the item outright: gone from the NPC, never
      // added to the player, and unobtainable for the rest of the run.
      // result.ok covers 'already' as well as 'added' -- both mean the player
      // has it and the NPC's copy is safe to drop.
      if (!addResult || !addResult.ok) {
        const reason = addResult ? addResult.reason : 'no result';
        console.error(`[NPCGameBridge] ${item.type} from ${npcId} was not added (${reason}) - leaving it with the NPC so it can be given again`);
        notDelivered = true;
        // Settle the entry first: after a KO it goes to the floor, and the alert should not tell the
        // player to ask again for an item that now lies by the body (review R1 n3).
        let droppedToFloor = false;
        _givesInFlight.delete(item); // the drop skips an entry whose give is still in flight
        try { droppedToFloor = (window.npcHostileSystem?.redropAfterRefusedGive?.(npcId, item) || 0) > 0; } catch (e) { /* the entry stays held */ }
        redropDone = true;
        if (window.gameAlert) {
          window.gameAlert(droppedToFloor
            ? `Could not take ${item.name || item.type}. It fell to the floor nearby.`
            : `Could not take ${item.name || item.type}. Try asking again.`, 'error', 'Item Not Received');
        }
        // notDelivered: the player did not get it. A caller that wrote a line claiming the item was
        // sent (a phone relay: "pushed you a copy") holds that line back (phone-chat-minigame.js).
        return { success: false, notDelivered: true, error: `${item.name || item.type} was not added (${reason})` };
      }

      delivered = true;
      // Play item pickup sound (same as picking up world items or taking from containers)
      if (window.playUISound) window.playUISound('item');

      // The toast outlives the chat: held while it is open, shown when it closes
      // (inventory.js announcePickup: the world-pickup wording, silent for notes and tray-filed items)
      window.announcePickup?.(tempSprite, addResult);

      // Whether the gift already has its notice (pickup toast, "Into your bag", "Added to <holder>", or the
      // note toast below), so the chat does not announce it a second time. Lock picks have none of these.
      let announced = addResult.bag === true || (addResult.reason === 'added'
        && !(/^notes\d*$/.test(item.type) && item.addToNotes !== false) && !/^lockpick(set)?$/.test(item.type));

      // Notes-family gifts have no inventory slot (inventory.js skips them), so
      // put them in the notepad the way reading a note in the world does,
      // and fire their onRead, or the player never sees what they were given.
      if (/^notes\d*$/.test(item.type)) {
        if (this._receiveNote(item)) announced = true;
      }

      // Remove from NPC's inventory (after server confirms)
      // Find the entry by identity: the list may have changed while the server answered, so an index
      // captured before the await can point at a different item.
      const heldAt = npc.itemsHeld.indexOf(item);
      if (heldAt !== -1) {
        npc.itemsHeld.splice(heldAt, 1);
      }

      // Emit event to update Ink variables
      if (window.eventDispatcher) {
        window.eventDispatcher.emit('npc_items_changed', { npcId });
      }

      const result = { success: true, item, npcId, announced };
      this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
      return result;
    } catch (error) {
      notDelivered = !delivered;
      // A throw after the server accepted but before the splice above (a cosmetic call) would leave the
      // delivered entry in itemsHeld; remove it here, by identity, so a later KO cannot drop a ghost copy.
      if (delivered) {
        try {
          const at = npc.itemsHeld.indexOf(item);
          if (at !== -1) npc.itemsHeld.splice(at, 1);
        } catch (e) { /* npc.itemsHeld is gone with its NPC */ }
      }
      const result = { success: delivered, error: error.message };
      if (delivered) {
        result.item = item;
        result.npcId = npcId;
      } else {
        result.notDelivered = true;
      }
      this._logAction('giveItem', { npcId, itemType, itemSelector }, result);
      return result;
    } finally {
      _givesInFlight.delete(item);
      // A KO that landed while this give was awaiting the server left the entry out of its drop.
      // Refused, it goes where the KO puts it: the floor, or it stays with its giver if still gated.
      if (notDelivered && !redropDone) {
        try { window.npcHostileSystem?.redropAfterRefusedGive?.(npcId, item); } catch (e) { /* the entry stays held */ }
      }
    }
  }

    /**
     * Show NPC's inventory items in container UI
     * @param {string} npcId - NPC identifier
     * @param {string[]} filterTypes - Array of item types to show (null = all)
     * @returns {Object} Result with success status
     */
    showNPCInventory(npcId, filterTypes = null) {
        if (!npcId) {
            const result = { success: false, error: 'No npcId provided' };
            this._logAction('showNPCInventory', { npcId, filterTypes }, result);
            return result;
        }

        const npc = window.npcManager?.getNPC(npcId);
        if (!npc) {
            const result = { success: false, error: `NPC ${npcId} not found` };
            this._logAction('showNPCInventory', { npcId, filterTypes }, result);
            return result;
        }

        if (!npc.itemsHeld || npc.itemsHeld.length === 0) {
            const result = { success: false, error: `NPC ${npcId} has no items` };
            this._logAction('showNPCInventory', { npcId, filterTypes }, result);
            return result;
        }

        // Filter items if types specified
        let itemsToShow = npc.itemsHeld;
        if (filterTypes && filterTypes.length > 0) {
            itemsToShow = npc.itemsHeld.filter(item => 
                filterTypes.includes(item.type)
            );
        }

        if (itemsToShow.length === 0) {
            const result = { success: false, error: 'No matching items to show' };
            this._logAction('showNPCInventory', { npcId, filterTypes }, result);
            return result;
        }

        // Open container minigame in NPC mode
        if (window.startContainerMinigame) {
            const ownerName = (npc.shownName && window.npcManager?.contactShownName?.(npc)) || npc.displayName;
            // Create a pseudo-container item for the minigame
            // The minigame expects a containerItem with scenarioData
            const containerItem = {
                scenarioData: {
                    name: `${ownerName}'s Items`,
                    type: 'npc_inventory',
                    observations: `Equipment and items held by ${ownerName}`
                },
                name: 'NPC Inventory',
                texture: { key: 'generic' },
                objectId: `npc_container_${npcId}`
            };

            // Save the current conversation state so we can return to it
            // This will be used by returnToConversationAfterNPCInventory()
            window.pendingConversationReturn = {
                npcId: npcId,
                type: window.currentConversationMinigameType || 'person-chat' // 'person-chat' or 'phone-chat'
            };

            // Pass additional NPC context through the minigame
            try {
                window.startContainerMinigame(containerItem, itemsToShow, false, null, {
                    mode: 'npc',
                    npcId: npcId,
                    npcDisplayName: ownerName,
                    npcAvatar: npc.avatar
                });
            } finally {
                // An open that did not happen (or threw) would leave the record naming a chat
                // nothing will resume (R3 M1)
                const cur = window.MinigameFramework?.currentMinigame;
                if (!cur || cur._ending || cur.mode !== 'npc') window.pendingConversationReturn = null;
            }

            const result = { success: true, npcId, itemCount: itemsToShow.length };
            this._logAction('showNPCInventory', { npcId, filterTypes }, result);
            return result;
        } else {
            const result = { success: false, error: 'Container minigame not available' };
            this._logAction('showNPCInventory', { npcId, filterTypes }, result);
            return result;
        }
    }

  /**
   * Set the current objective text
   * @param {string} text - Objective text to display
   * @returns {Object} Result object with success status
   */
  setObjective(text) {
    if (!text) {
      const result = { success: false, error: 'No objective text provided' };
      this._logAction('setObjective', { text }, result);
      return result;
    }

    if (!window.gameState) {
      window.gameState = {};
    }

    window.gameState.currentObjective = text;

    // Show notification if notification system exists
    if (window.showNotification) {
      window.showNotification(`New Objective: ${text}`, 'objective');
    } else {
      console.log(`📋 New Objective: ${text}`);
    }

    // Emit event
    if (window.eventDispatcher) {
      window.eventDispatcher.emit('objective_set', {
        objective: text,
        source: 'npc'
      });
    }

    const result = { success: true, objective: text };
    this._logAction('setObjective', { text }, result);
    return result;
  }

  /**
   * Reveal a secret or piece of information
   * @param {string} secretId - Unique identifier for the secret
   * @param {*} data - The secret data (string, object, etc.)
   * @returns {Object} Result object with success status
   */
  revealSecret(secretId, data) {
    if (!secretId) {
      const result = { success: false, error: 'No secretId provided' };
      this._logAction('revealSecret', { secretId, data }, result);
      return result;
    }

    if (!window.gameState) {
      window.gameState = {};
    }

    if (!window.gameState.revealedSecrets) {
      window.gameState.revealedSecrets = {};
    }

    window.gameState.revealedSecrets[secretId] = {
      data,
      timestamp: Date.now(),
      source: 'npc'
    };

    console.log(`🔍 Secret revealed: ${secretId}`, data);

    // Emit event
    if (window.eventDispatcher) {
      window.eventDispatcher.emit('secret_revealed', {
        secretId,
        data,
        source: 'npc'
      });
    }

    const result = { success: true, secretId, data };
    this._logAction('revealSecret', { secretId, data }, result);
    return result;
  }

  /**
   * Add a note to the player's notes
   * @param {string} title - Note title
   * @param {string} content - Note content
   * @returns {Object} Result object with success status
   */
  addNote(title, content) {
    if (!title || !content) {
      const result = { success: false, error: 'Title and content required' };
      this._logAction('addNote', { title, content }, result);
      return result;
    }

    if (!window.gameState) {
      window.gameState = {};
    }

    if (!window.gameState.notes) {
      window.gameState.notes = [];
    }

    // The viewer reads `text`, and the save and the server merge go by `id`
    const note = {
      id: window.nextNoteId?.() ?? Date.now() * 1000,
      title,
      content,
      text: String(content),
      timestamp: Date.now(),
      source: 'npc'
    };

    window.gameState.notes.push(note);

    // Show notification
    if (window.showNotification) {
      window.showNotification(`New Note: ${title}`, 'info');
    }

    // Emit event
    if (window.eventDispatcher) {
      window.eventDispatcher.emit('note_added', {
        title,
        source: 'npc'
      });
    }

    const result = { success: true, note };
    this._logAction('addNote', { title, content }, result);
    return result;
  }

  /**
   * Trigger a game event
   * @param {string} eventName - Name of the event
   * @param {Object} eventData - Event data
   * @returns {Object} Result object with success status
   */
  triggerEvent(eventName, eventData = {}) {
    if (!eventName) {
      const result = { success: false, error: 'No eventName provided' };
      this._logAction('triggerEvent', { eventName, eventData }, result);
      return result;
    }

    if (!window.eventDispatcher) {
      const result = { success: false, error: 'Event dispatcher not available' };
      this._logAction('triggerEvent', { eventName, eventData }, result);
      return result;
    }

    window.eventDispatcher.emit(eventName, {
      ...eventData,
      source: 'npc'
    });

    const result = { success: true, eventName, eventData };
    this._logAction('triggerEvent', { eventName, eventData }, result);
    return result;
  }

  /**
   * Mark a room as discovered
   * @param {string} roomId - Room ID to discover
   * @returns {Object} Result object with success status
   */
  discoverRoom(roomId) {
    if (!roomId) {
      const result = { success: false, error: 'No roomId provided' };
      this._logAction('discoverRoom', { roomId }, result);
      return result;
    }

    if (!window.discoveredRooms) {
      window.discoveredRooms = new Set();
    }

    window.discoveredRooms.add(roomId);

    // Emit event
    if (window.eventDispatcher) {
      window.eventDispatcher.emit('room_discovered', {
        roomId,
        source: 'npc'
      });
    }

    const result = { success: true, roomId };
    this._logAction('discoverRoom', { roomId }, result);
    return result;
  }

  /**
   * Get the action log for debugging
   * @returns {Array} Array of logged actions
   */
  getActionLog() {
    return this.actionLog;
  }

  /**
   * Clear the action log
   */
  clearActionLog() {
    this.actionLog = [];
  }

  // ===== NPC BEHAVIOR CONTROL METHODS =====

  /**
   * Set NPC hostile state
   * @param {string} npcId - NPC identifier
   * @param {boolean} hostile - Hostile state
   * @returns {Object} Result object with success status
   */
  setNPCHostile(npcId, hostile) {
    console.log(`🎮 npc-game-bridge.setNPCHostile called: ${npcId} → ${hostile}`);
    
    if (!window.npcBehaviorManager) {
      const result = { success: false, error: 'NPCBehaviorManager not initialized' };
      this._logAction('setNPCHostile', { npcId, hostile }, result);
      return result;
    }

    const behavior = window.npcBehaviorManager.getBehavior(npcId);
    if (behavior) {
      // A nonCombatant NPC is never in a fight: report the refusal instead of success
      if (hostile && window.npcHostileSystem?.isNPCNonCombatant?.(npcId)) {
        const result = { success: false, error: `NPC ${npcId} is nonCombatant and cannot turn hostile` };
        this._logAction('setNPCHostile', { npcId, hostile }, result);
        return result;
      }
      behavior.setState('hostile', hostile);
      console.log(`🎮 Set behavior hostile for ${npcId}`);
      
      // Also update the hostile system to emit events and trigger health bars
      if (window.npcHostileSystem) {
        console.log(`🎮 Calling npcHostileSystem.setNPCHostile for ${npcId}`);
        // Pass behavior config so hostile system can get attackDamage
        window.npcHostileSystem.setNPCHostile(npcId, hostile, behavior.config?.hostile);
      } else {
        console.warn(`🎮 npcHostileSystem not found!`);
      }
      
      const result = { success: true, npcId, hostile };
      this._logAction('setNPCHostile', { npcId, hostile }, result);
      return result;
    } else {
      const result = { success: false, error: `Behavior not found for NPC: ${npcId}` };
      this._logAction('setNPCHostile', { npcId, hostile }, result);
      return result;
    }
  }

  /**
   * Set NPC influence score
   * @param {string} npcId - NPC identifier
   * @param {number} influence - Influence value
   * @returns {Object} Result object with success status
   */
  setNPCInfluence(npcId, influence) {
    if (!window.npcBehaviorManager) {
      const result = { success: false, error: 'NPCBehaviorManager not initialized' };
      this._logAction('setNPCInfluence', { npcId, influence }, result);
      return result;
    }

    const behavior = window.npcBehaviorManager.getBehavior(npcId);
    if (behavior) {
      behavior.setState('influence', influence);

      // Check if influence change should trigger hostile state
      this._updateNPCBehaviorFromInfluence(npcId, influence);

      const result = { success: true, npcId, influence };
      this._logAction('setNPCInfluence', { npcId, influence }, result);
      return result;
    } else {
      const result = { success: false, error: `Behavior not found for NPC: ${npcId}` };
      this._logAction('setNPCInfluence', { npcId, influence }, result);
      return result;
    }
  }

  /**
   * Toggle NPC patrol mode
   * @param {string} npcId - NPC identifier
   * @param {boolean} enabled - Patrol enabled
   * @returns {Object} Result object with success status
   */
  setNPCPatrol(npcId, enabled) {
    if (!window.npcBehaviorManager) {
      const result = { success: false, error: 'NPCBehaviorManager not initialized' };
      this._logAction('setNPCPatrol', { npcId, enabled }, result);
      return result;
    }

    const behavior = window.npcBehaviorManager.getBehavior(npcId);
    if (behavior) {
      behavior.setState('patrol', enabled);
      const result = { success: true, npcId, enabled };
      this._logAction('setNPCPatrol', { npcId, enabled }, result);
      return result;
    } else {
      const result = { success: false, error: `Behavior not found for NPC: ${npcId}` };
      this._logAction('setNPCPatrol', { npcId, enabled }, result);
      return result;
    }
  }

  /**
   * Set NPC personal space distance
   * @param {string} npcId - NPC identifier
   * @param {number} distance - Personal space distance in pixels
   * @returns {Object} Result object with success status
   */
  setNPCPersonalSpace(npcId, distance) {
    if (!window.npcBehaviorManager) {
      const result = { success: false, error: 'NPCBehaviorManager not initialized' };
      this._logAction('setNPCPersonalSpace', { npcId, distance }, result);
      return result;
    }

    const behavior = window.npcBehaviorManager.getBehavior(npcId);
    if (behavior) {
      behavior.setState('personalSpaceDistance', distance);
      const result = { success: true, npcId, distance };
      this._logAction('setNPCPersonalSpace', { npcId, distance }, result);
      return result;
    } else {
      const result = { success: false, error: `Behavior not found for NPC: ${npcId}` };
      this._logAction('setNPCPersonalSpace', { npcId, distance }, result);
      return result;
    }
  }

  /**
   * Update NPC behavior based on influence value
   * (Internal method - called by setNPCInfluence)
   * @param {string} npcId - NPC identifier
   * @param {number} influence - Influence value
   * @private
   */

  /**
   * Remove an NPC from the scene (arrested, surrendered, escorted away).
   * Destroys the sprite immediately and persists the removal so the NPC
   * does not reappear after a browser refresh.
   * @param {string} npcId - NPC to remove
   * @returns {Promise<Object>} Result object with success status
   */
  async removeNpcFromScene(npcId) {
    if (!npcId) {
      const result = { success: false, error: 'No NPC ID provided' };
      this._logAction('removeNpcFromScene', { npcId }, result);
      return result;
    }

    const npc = window.npcManager?.getNPC(npcId);
    if (!npc) {
      const result = { success: false, error: `NPC ${npcId} not found` };
      this._logAction('removeNpcFromScene', { npcId }, result);
      return result;
    }

    const roomId = npc.roomId;

    // Destroy sprite immediately so the NPC disappears from the world
    const sprite = npc._sprite || npc.sprite ||
      Object.values(window.rooms || {}).map(r => r?.npcSprites?.find?.(s => s.npcId === npcId)).find(Boolean);
    // The fighter's attack record, token and hold go with it: a swing in progress must not keep a token for 2 s (slice 5 R2 m1)
    window.npcCombat?.cancelAttack?.(npcId, 'phase');
    window.npcCombat?.clearHold?.(npcId);
    if (sprite && !isGone(sprite)) {
      sprite.destroy();
    }
    // Take the dead sprite out of every room's list, so tap collection, the player's guard and nearestHostile
    // never see a ghost. Every room, not only npc.roomId: a walker's roomId changes as it crosses rooms, but
    // its sprite stays in the list of the room it was created in. The npcManager record stays: ink, phone and
    // history still read it, and a reload drops the NPC through the server's npcs_removed list. Spliced in
    // place, because other code may hold the array.
    for (const room of Object.values(window.rooms || {})) {
      const list = room?.npcSprites;
      if (!Array.isArray(list)) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i] === sprite || list[i]?.npcId === npcId) list.splice(i, 1);
      }
    }

    // Persist the removal server-side so the NPC stays gone after reload
    if (window.RoomStateSync && roomId) {
      window.RoomStateSync.removeNpcFromScene(roomId, npcId).catch(err => {
        console.error(`Failed to persist scene removal for NPC ${npcId}:`, err);
      });
    }

    console.log(`🚪 NPC ${npcId} removed from scene (room: ${roomId})`);
    const result = { success: true, npcId, roomId };
    this._logAction('removeNpcFromScene', { npcId }, result);
    return result;
  }

  _updateNPCBehaviorFromInfluence(npcId, influence) {
    const behavior = window.npcBehaviorManager.getBehavior(npcId);
    if (!behavior) return;

    const threshold = behavior.config.hostile.influenceThreshold;

    // Auto-trigger hostile if influence drops below threshold
    if (influence < threshold && !behavior.hostile) {
      this.setNPCHostile(npcId, true);
      console.log(`⚠️ NPC ${npcId} became hostile due to low influence (${influence} < ${threshold})`);
    }
    // Auto-disable hostile if influence recovers
    else if (influence >= threshold && behavior.hostile) {
      this.setNPCHostile(npcId, false);
      console.log(`✅ NPC ${npcId} no longer hostile (influence: ${influence})`);
    }
  }
}

// Create singleton instance
const bridge = new NPCGameBridge();

// Export default for ES6 modules
export default bridge;

// Also make available globally for Ink external functions
if (typeof window !== 'undefined') {
  window.NPCGameBridge = bridge;
  
  // Register convenience methods globally for Ink
  window.npcUnlockDoor = (roomId) => bridge.unlockDoor(roomId);
  window.npcGiveItem = (npcId, itemType, itemSelector) => bridge.giveItem(npcId, itemType, itemSelector);
  window.npcShowInventory = (npcId, filterTypes) => bridge.showNPCInventory(npcId, filterTypes);
  window.npcSetObjective = (text) => bridge.setObjective(text);
  window.npcRevealSecret = (secretId, data) => bridge.revealSecret(secretId, data);
  window.npcAddNote = (title, content) => bridge.addNote(title, content);
  window.npcTriggerEvent = (eventName, eventData) => bridge.triggerEvent(eventName, eventData);
  window.npcRemoveFromScene = (npcId) => bridge.removeNpcFromScene(npcId);
  window.npcDiscoverRoom = (roomId) => bridge.discoverRoom(roomId);

  // NPC Behavior control methods
  window.npcSetHostile = (npcId, hostile) => bridge.setNPCHostile(npcId, hostile);
  window.npcSetInfluence = (npcId, influence) => bridge.setNPCInfluence(npcId, influence);
  window.npcSetPatrol = (npcId, enabled) => bridge.setNPCPatrol(npcId, enabled);
  window.npcSetPersonalSpace = (npcId, distance) => bridge.setNPCPersonalSpace(npcId, distance);

  // Also expose bridge instance for direct access
  window.npcGameBridge = bridge;
}
