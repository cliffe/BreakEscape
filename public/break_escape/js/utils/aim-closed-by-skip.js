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
 * task (before or after) shows its tick instead. First truthy global wins. ending-check.js keeps a copy of this rule (lostTaskPhrase) so it needs no new import.
 */
export function taskLostPhrase(task, aim = null) {
  if (!task || task.status !== 'active') return '';
  if (task.optional !== true && aim?.optional !== true) return '';
  const map = task.lostWhenGlobal;
  if (!map || typeof map !== 'object' || Array.isArray(map)) return '';
  const globals = globalThis.window?.gameState?.globalVariables || {};
  for (const [name, phrase] of Object.entries(map)) {
    if (globals[name]) return (typeof phrase === 'string' && phrase.trim()) ? phrase.trim() : LOST_DEFAULT_PHRASE;
  }
  return '';
}
