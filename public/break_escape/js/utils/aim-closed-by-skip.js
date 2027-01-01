/**
 * True for a closed aim whose shown tasks were all skipped, none done (skipTask closing a
 * non-story-gated aim). Such an aim reads as closed, not completed: the Objectives panel shows a
 * dash and the aim toast is the "closed" one, with no trophy and no completion sound, in every
 * mission. An aim with any task done, or one still active, is not skip-closed. Locked tasks are
 * not shown, so they are ignored. Pure; the panel and the aim toast share it.
 */
export function aimClosedBySkip(aim) {
  if (!aim || aim.status !== 'completed') return false;
  const shown = (aim.tasks || []).filter(t => t.status !== 'locked');
  return shown.length > 0 && shown.every(t => t.status === 'skipped');
}

/**
 * True for a completed task whose `failedWhenGlobal` (scenario data, opt-in) names a global that is
 * now truthy: the player did it and it went wrong (sis01's reinfected restore). Display only: the
 * task keeps its status and nothing else about it changes. The panel shows a cross instead of a
 * tick, and the toasts lose their tick, trophy and chime.
 */
export function taskShownFailed(task) {
  const name = task?.failedWhenGlobal;
  if (task?.status !== 'completed' || typeof name !== 'string' || !name) return false;
  const globals = globalThis.window?.gameState?.globalVariables || {};
  return !!globals[name];
}

/** True for a completed aim with a task shown failed. */
export function aimShownFailed(aim) {
  return aim?.status === 'completed' && (aim.tasks || []).some(taskShownFailed);
}

/** The words a lost task shows when its lostWhenGlobal entry gives none. */
export const LOST_DEFAULT_PHRASE = 'Too late';

/**
 * The phrase for an optional task marked lost, else ''. A task may carry
 * `lostWhenGlobal: { "<global>": "<short phrase>" }` (scenario data, opt-in, optional tasks only):
 * while that global is truthy and the task is still active, the objectives panel shows it struck
 * through with the phrase (an empty phrase reads "Too late"), the pill counts it as not to do and the
 * ending warning leaves it out. A finished aim holding one stays open, and one lost during play gets
 * a plain toast. No status change, nothing sent to the server, the score is unchanged. A completed
 * task (before or after) shows its tick instead. First truthy global wins; then lostWhenKO (below). ending-check.js uses this same function.
 */
export function taskLostPhrase(task, aim = null) {
  if (!task || task.status !== 'active') return '';
  if (task.optional !== true && aim?.optional !== true) return '';
  const map = task.lostWhenGlobal;
  if (map && typeof map === 'object' && !Array.isArray(map)) {
    const globals = globalThis.window?.gameState?.globalVariables || {};
    for (const [name, phrase] of Object.entries(map)) {
      if (globals[name]) return (typeof phrase === 'string' && phrase.trim()) ? phrase.trim() : LOST_DEFAULT_PHRASE;
    }
  }
  // lostWhenKO: "<npc id>", the person the side quest is for. Once they are knocked out (their held
  // reward drops with everything else) the task reads "No longer needed", by the same lost rule.
  if (typeof task.lostWhenKO === 'string' && task.lostWhenKO && koNow(task.lostWhenKO)) return KO_LOST_PHRASE;
  return '';
}

/** The words a task shows once the person it is for is knocked out (lostWhenKO). */
export const KO_LOST_PHRASE = 'No longer needed';

function koNow(npcId) {
  try {
    const w = globalThis.window;
    // knockedOutNpcs (from GET /scenario) covers a reload: a room not yet loaded has restored no KO
    return w?.npcHostileSystem?.isNPCKO?.(npcId) === true || w?.gameScenario?.knockedOutNpcs?.includes(npcId) === true;
  } catch (e) { return false; }
}

/**
 * True for an active aim with nothing left to do because every task neither completed nor skipped
 * is "No longer needed" (locked ones included: they could never be done either). It reads as closed,
 * not completed, and the pill passes over it. Display only: the aim's status does not change.
 */
export function aimNoLongerNeeded(aim) {
  if (!aim || aim.status !== 'active') return false;
  const left = (aim.tasks || []).filter(t => t.status !== 'completed' && t.status !== 'skipped');
  return left.length > 0 && left.every(t => (t.status === 'active' || t.status === 'locked')
    && taskLostPhrase({ ...t, status: 'active' }, aim) === KO_LOST_PHRASE);
}

/** The longest reward text shown; the validator refuses a longer one. */
export const REWARD_MAX = 60;

/**
 * "Reward: <text>" for a task that names its reward (task.reward, scenario data, opt-in), else ''.
 * Plain text: callers escape it or set it as text. Spaces are collapsed and it is cut at REWARD_MAX.
 */
export function taskRewardText(task) {
  const raw = task?.reward;
  if (typeof raw !== 'string') return '';
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, REWARD_MAX).trim();
  return text ? `Reward: ${text}` : '';
}
