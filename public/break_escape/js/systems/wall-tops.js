/**
 * Wall tops by material (EH2 slice B fills this in). A1 only plants the hook: core/rooms.js asks
 * window.WallTops?.textureFor(roomId, tilesetName) when it binds a room's tileset, and a null answer means
 * "use the sheet as painted". Until slice B, this stub always answers null, so nothing changes.
 */
if (typeof window !== 'undefined') {
    window.WallTops = { textureFor: () => null };
}
