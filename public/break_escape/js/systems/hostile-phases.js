// Boss phases and per-difficulty patches for an authored hostile (combat slice 7, Dagon). Pure: this file
// imports nothing, so the engine, the sim helper and the tests all read the same rules.
//
// A hostile block may carry
//   phases:       [{ atHPFraction, set: {...} }, ...]  entry i is phase i + 2; phase 1 is the base config
//   byDifficulty: { story|standard|hard: {...} }        applied last, so every key it names is final
// resolveWorkingHostile(base, { phase, dial }) returns the config the NPC fights with: the base, then the
// sets of phases 2 to `phase` in order, then byDifficulty[dial]. The base is never written to.

// What a phase's `set` may name (the validator rejects anything else)
export const SET_WHITELIST = ['fightStyle', 'poise', 'staggerMs', 'guardReactivity', 'guardBreakAt', 'attackDamage',
  'attackCooldown', 'windupScale', 'recoveryMs', 'openAfterSwingMs', 'tint', 'areaAttack'];
// byDifficulty takes the same keys minus attackDamage: the dial already scales a melee number
export const DIFFICULTY_WHITELIST = SET_WHITELIST.filter((k) => k !== 'attackDamage');
// A phase or difficulty may patch only these keys of the base areaAttack (never rings, radius, blockedBy)
export const AREA_PATCH_KEYS = ['cooldownMs', 'damage', 'windUpMs'];
export const DIFFICULTY_NAMES = ['story', 'standard', 'hard'];
export const MAX_PHASE_ENTRIES = 3;
export const WINDUP_SCALE_RANGE = [0.5, 1.5];
export const RECOVERY_MS_RANGE = [300, 3000];

const EPS = 1e-9;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

const phaseListCache = new WeakMap();

/**
 * The usable phase entries of an authored `phases` array, in order: each needs a number atHPFraction strictly
 * between 0 and 1 and strictly below the entry before it; at most three. An entry that breaks that ends the list.
 * The same array returns the same list.
 */
export function normalisePhases(phases) {
  if (!Array.isArray(phases)) return [];
  const cached = phaseListCache.get(phases);
  if (cached) return cached;
  const out = [];
  let last = 1;
  for (const entry of phases) {
    if (out.length >= MAX_PHASE_ENTRIES) break;
    const at = entry?.atHPFraction;
    if (typeof at !== 'number' || !Number.isFinite(at) || !(at > 0) || !(at < last)) break;
    out.push({ atHPFraction: at, set: isObj(entry.set) ? entry.set : {} });
    last = at;
  }
  phaseListCache.set(phases, out);
  return out;
}

/**
 * The phase (1 to entries + 1) for an HP fraction: the deepest entry whose atHPFraction is at or above
 * the fraction, plus one. Phase 1 is the base config. A fraction of exactly an entry's value is in that phase.
 */
export function phaseForFraction(phases, fraction) {
  const list = normalisePhases(phases);
  if (typeof fraction !== 'number' || Number.isNaN(fraction)) return 1;
  let phase = 1;
  for (let i = 0; i < list.length; i++) {
    if (fraction <= list[i].atHPFraction + EPS) phase = i + 2;
  }
  return phase;
}

/** How many phases the base has (1 when it has none). */
export function phaseCount(base) {
  return normalisePhases(base?.phases).length + 1;
}

/** True when a base has anything for the resolver to apply. */
export function hasPhasesOrDifficulty(base) {
  return !!base && (normalisePhases(base.phases).length > 0 || isObj(base.byDifficulty));
}

// One patch (a phase set or a byDifficulty entry) onto the working object. `areaPatch` collects the
// areaAttack keys so the working areaAttack is built once, as a new object.
function applySet(working, set, whitelist, areaPatch) {
  if (!isObj(set)) return;
  for (const key of whitelist) {
    const v = set[key];
    if (v === undefined || v === null) continue;
    if (key === 'areaAttack') {
      if (!isObj(v)) continue;
      for (const k of AREA_PATCH_KEYS) {
        if (typeof v[k] === 'number' && Number.isFinite(v[k])) areaPatch[k] = v[k];
      }
      continue;
    }
    if (key === 'windupScale') {
      if (typeof v === 'number' && Number.isFinite(v)) working.windupScale = clamp(v, WINDUP_SCALE_RANGE);
      continue;
    }
    if (key === 'recoveryMs') {
      if (typeof v === 'number' && Number.isFinite(v)) working.recoveryMs = clamp(v, RECOVERY_MS_RANGE);
      continue;
    }
    working[key] = v;
    if (key === 'attackDamage') working.attackDamageAuthored = true;
  }
}

/** A tint as the number Phaser takes: "#8fbf4a" or "0x8fbf4a" or a number; null for anything else. */
export function tintToNumber(tint) {
  if (typeof tint === 'number') return Number.isInteger(tint) && tint >= 0 && tint <= 0xffffff ? tint : null;
  if (typeof tint !== 'string') return null;
  const m = /^(?:#|0x)([0-9a-f]{6})$/i.exec(tint.trim());
  return m ? parseInt(m[1], 16) : null;
}

const workingCache = new WeakMap();

/**
 * The config an NPC fights with at `phase` (1 = base) under difficulty `dial`. Pure and cached: the same base,
 * phase and dial return the same object, so identity caches downstream (the ring spec, the per-NPC style) hold
 * until a crossing or a dial change. A base with no phases and no byDifficulty is returned as it is.
 * `areaAttack` is a new object whenever anything patches it and the base object otherwise.
 * `working.phase` carries the phase number.
 */
export function resolveWorkingHostile(base, { phase = 1, dial } = {}) {
  if (!isObj(base)) return base;
  if (!hasPhasesOrDifficulty(base)) return base;
  const list = normalisePhases(base.phases);
  const p = Math.min(Math.max(1, Math.floor(phase) || 1), list.length + 1);
  const dialKey = DIFFICULTY_NAMES.includes(dial) ? dial : '';
  const key = `${p}|${dialKey}`;
  let byKey = workingCache.get(base);
  if (!byKey) { byKey = new Map(); workingCache.set(base, byKey); }
  const hit = byKey.get(key);
  if (hit) return hit;

  const working = { ...base };
  const areaPatch = {};
  for (let i = 0; i < p - 1; i++) applySet(working, list[i].set, SET_WHITELIST, areaPatch);
  // byDifficulty is applied last and names keys that are final: it can patch areaAttack keys a phase set too
  if (dialKey && isObj(base.byDifficulty)) applySet(working, base.byDifficulty[dialKey], DIFFICULTY_WHITELIST, areaPatch);
  if (Object.keys(areaPatch).length && isObj(base.areaAttack)) {
    working.areaAttack = { ...base.areaAttack, ...areaPatch };
  }
  working.phase = p;
  byKey.set(key, working);
  return working;
}
