/**
 * Is a Phaser game object destroyed?
 *
 * Phaser 3 game objects have no `destroyed` property. GameObject.destroy() (3.60) sets
 * `active = false`, `visible = false`, `body = undefined` and `scene = undefined`, and a
 * second destroy() returns early on `!this.scene`. So a destroyed object is one that is
 * missing or has lost its scene. A live Phaser object always carries a `scene` key (the
 * constructor sets it), so `scene` counts only when the key is present: plain data objects
 * and test fakes with no scene key are not "gone".
 *
 * `active` is deliberately NOT tested. Break Escape sets `active = false` on live objects to
 * mean "picked up" or "inactive" (inventory.js, consumables.js, doors.js door setActive(false),
 * rooms.js), so `active === false` is not evidence of destruction. A site that also wants
 * "not active" writes `obj.active === false || isGone(obj)` explicitly.
 * Never test `obj.destroyed`: it is always undefined on a Phaser object.
 *
 * `isGone` and `isAlive` accept null and undefined.
 */
export function isGone(obj) {
  return !obj || ('scene' in obj && !obj.scene);
}

export function isAlive(obj) {
  return !isGone(obj);
}
