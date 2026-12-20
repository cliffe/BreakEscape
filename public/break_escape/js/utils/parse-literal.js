/**
 * Shared right-hand-side literal parser for the condition evaluators
 * (global-condition, conditional-text, npc-manager event conditions, scenario timers).
 *
 * Gives true/false/null/undefined, a number, or a string. A quoted token has its quotes
 * stripped and \' \" \\ unescaped, so `name === 'O\'Brien'` compares against O'Brien.
 * A backslash before any other character stays as written. Anything else is returned
 * as the trimmed text.
 */
export function parseLiteral(token) {
  const t = String(token ?? '').trim();
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (t === 'undefined') return undefined;
  const num = Number(t);
  if (!Number.isNaN(num) && t !== '') return num;
  const strMatch = t.match(/^['"](.*)['"]$/);
  if (strMatch) return strMatch[1].replace(/\\(['"\\])/g, '$1');
  return t;
}
