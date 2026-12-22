export const CombatEvents = {
  PLAYER_HP_CHANGED: 'player_hp_changed',
  PLAYER_KO: 'player_ko',
  NPC_HOSTILE_CHANGED: 'npc_hostile_state_changed',
  NPC_BECAME_HOSTILE: 'npc_became_hostile',
  NPC_KO: 'npc_ko',
  // A player punch that landed (did damage) on an NPC: { npcId, damage }. Emitted once per landed hit by
  // player-combat.js applyDamage, never for a miss, a refused hit (koImmune, nonCombatant, held, already KO)
  // or damage from anything else. Progress-bar timers (ui/scenario-timer-dispatcher.js) pause on it.
  NPC_HIT_BY_PLAYER: 'npc_hit_by_player'
};
