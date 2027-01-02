export const CombatEvents = {
  PLAYER_HP_CHANGED: 'player_hp_changed',
  PLAYER_KO: 'player_ko',
  NPC_HOSTILE_CHANGED: 'npc_hostile_state_changed',
  NPC_BECAME_HOSTILE: 'npc_became_hostile',
  NPC_KO: 'npc_ko',
  // A player punch that landed (did damage) on an NPC: { npcId, damage }. Emitted once per landed hit by
  // player-combat.js applyDamage, never for a miss, a refused hit (koImmune, nonCombatant, held, already KO)
  // or damage from anything else. Progress-bar timers (ui/scenario-timer-dispatcher.js) pause on it.
  NPC_HIT_BY_PLAYER: 'npc_hit_by_player',
  // NPC blocking (npc-combat.js), for the look of a covered-up fighter. All carry { npcId }:
  // up { npcId, own } (own: a guarded style's own guard was already up), hit { npcId, count, kind, strain, breakAt }
  // (count: punches taken on this guard, 1 for the one that raised it), dropped { npcId, reason: 'time' | 'idle' |
  // 'attack' | 'stagger' | 'moved' | 'parry' | 'beat' | 'rest' | 'reset', counter, openMs } (counter: a counter-jab is owed;
  // openMs: how long it is left open, 0 for none), broken { npcId, caught }
  // (caught: the answer to a counter-jab's "!" landed first, or a cross landed as the guard dropped)
  NPC_GUARD_UP: 'npc_guard_up',
  NPC_GUARD_HIT: 'npc_guard_hit', // not sent for the punch that breaks the guard
  NPC_GUARD_DROPPED: 'npc_guard_dropped',
  NPC_GUARD_BROKEN: 'npc_guard_broken',
  NPC_GUARD_HELD: 'npc_guard_held' // pressed on a red shield: nothing breaks that guard or its counter
};
