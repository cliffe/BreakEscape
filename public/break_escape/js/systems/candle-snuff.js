/**
 * Candle-out (EH2 slice C fills this in). A1 plants only the import. Slice C registers its 100 ms check through
 * the atmosphere hook, the way effects register, so game.js needs no edit of its own:
 *   window.atmosphere.registerTicker('candleSnuff', { everyMs: 100, update(time, dt, visibleRooms) { ... } });
 * A ticker runs whatever the player's atmosphere level, because a candle going out is part of the room, not an effect.
 */
export {};
