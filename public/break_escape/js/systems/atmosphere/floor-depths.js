/**
 * The draw order at floor level, shared by window-light.js (daylight) and shadows.js (drop shadows):
 *
 *   floor tiles  <  daylight patch  <  drop shadows  <  the thing casting each shadow
 *
 * - Floor, wall and painted room art (rugs included) are tile layers at most ROOM_LAYER_OFFSETS.other above the
 *   room's floor top, plus a seam bias of a few thousandths.
 * - Daylight lies DAYLIGHT_ABOVE_LAYER over the highest of those layers.
 * - A shadow is NOT in a floor-level band: it sits SHADOW_UNDER_OWNER below its owner, so it also falls across
 *   whatever stands further up the room. It stays above daylight because anything standing on the floor is at
 *   least OBJECT_ABOVE_BOTTOM over the floor top (core/rooms.js: depth = bottom y + 0.5).
 *
 * test/js/atmosphere-floor-order.test.mjs fails if this order changes.
 */
import { LIGHT_DEPTH } from '../../utils/constants.js';
import { ROOM_LAYER_OFFSETS } from '../../utils/room-stacking.js';

export const DAYLIGHT_ABOVE_LAYER = 0.02;
export const SHADOW_UNDER_OWNER = 0.01;
export const OBJECT_ABOVE_BOTTOM = 0.5;

/** Daylight's depth over `topLayer`, the depth of the room's highest tile layer (worked out from floorTop if unknown). */
export function daylightDepth(floorTop, topLayer) {
    return (Number.isFinite(topLayer) ? topLayer : floorTop + ROOM_LAYER_OFFSETS.other) + DAYLIGHT_ABOVE_LAYER;
}

/** A drop shadow's depth: just under its owner, and always under the light map. */
export const shadowDepth = (owner) => Math.min((owner?.depth ?? 0) - SHADOW_UNDER_OWNER, LIGHT_DEPTH - 1);
