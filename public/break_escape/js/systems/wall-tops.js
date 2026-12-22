/**
 * Wall tops by material (EH2 slice B fills this in). A1 only plants the hook: core/rooms.js asks
 * window.WallTops?.textureFor(roomId, tilesetName) when it binds a room's tileset, and a null answer means
 * "use the sheet as painted". Until slice B, this stub always answers null, so nothing changes.
 *
 * Slice B: a room's own `wallTop` does NOT reach the browser in the scenario bootstrap. The server keeps a fixed
 * list of room fields (app/models/break_escape/game.rb, around line 3398) that holds `lighting` and the top-level keys
 * but not a room's `wallTop`. Read it from the loaded room data (rooms[id] once the room has loaded), not from
 * gameScenario.rooms[id] at bootstrap. Adding the field to that list is a server change and needs an Opus pass first.
 */
if (typeof window !== 'undefined') {
    window.WallTops = { textureFor: () => null };
}
