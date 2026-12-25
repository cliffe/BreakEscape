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
