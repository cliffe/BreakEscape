/**
 * Is a Phaser game object gone?
 *
 * Phaser 3 game objects have no `destroyed` property. GameObject.destroy()
 * (3.60) sets `active = false`, `visible = false`, `body = undefined` and
 * `scene = undefined`, and a second destroy() returns early on `!this.scene`.
 * So a dead object is one that is missing, inactive or has lost its scene. A live Phaser
 * object always carries a `scene` key (the constructor sets it), so `scene` counts only
 * when the key is present: plain data objects and test fakes with no scene key are not "gone".
 * Never test `obj.destroyed`: it is always undefined on a Phaser object.
 *
 * `isGone` and `isAlive` accept null and undefined.
 */
export function isGone(obj) {
  return !obj || obj.active === false || ('scene' in obj && !obj.scene);
}

export function isAlive(obj) {
  return !isGone(obj);
}
