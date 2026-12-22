/**
 * Candle-out (EH2 slice C fills this in). A1 plants only the import. Slice C registers its 100 ms check through
 * the atmosphere hook, the way effects register, so game.js needs no edit of its own:
 *   window.atmosphere.registerTicker('candleSnuff', {
 *       everyMs: 100,
 *       enabled: (scenario) => <true only when some object in the scenario is snuffable>,
 *       update(time, dt, visibleRooms) { ... },
 *   });
 * A ticker runs whatever the player's atmosphere level, because a candle going out is part of the room, not an effect.
 * It must give `enabled`: the registry keeps the answer per scenario object and skips the ticker (no accumulator and
 * no visible-room walk) when it is false, so a mission with no snuffable candle pays nothing for it every frame.
 * Without `enabled` a ticker runs in every scenario.
 */
export {};
