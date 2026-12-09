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
