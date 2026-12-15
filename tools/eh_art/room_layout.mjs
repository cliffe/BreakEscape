// Shared column rule: the east room OWNS the column (logic), the west room PAINTS on top of it (its last column shows).
// Prints the engine's own room positions and dimensions for a scenario, as JSON (used by check_shared_columns.py).
// Input on stdin: { startRoom, rooms: { id: { type, connections } }, sizes: { type: [widthTiles, heightTiles] } }
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis;
globalThis.Phaser = new Proxy(function () {}, { get: () => () => 0 });
const log = console.log;
console.log = console.warn = console.error = () => {};
const input = JSON.parse(readFileSync(0, 'utf8'));
const rooms = await import(join(here, '../../public/break_escape/js/core/rooms.js'));
const tilemaps = { get: (t) => input.sizes[t] ? { json: { width: input.sizes[t][0], height: input.sizes[t][1] } } : undefined };
window.gameScenario = { startRoom: input.startRoom, rooms: input.rooms };
const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
log(JSON.stringify({ positions, dims: window.roomDimensions }));
