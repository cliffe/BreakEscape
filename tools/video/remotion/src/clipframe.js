// Which frame of a title/close clip to show at shot frame `frame`. Plain JS so node tests can import it.
// The clip plays forward to its last frame (frames - 1). With reverse > 0 it then plays backwards for that many whole frames
// (a reversed copy: last, last-1, ...), so the motion turns on adjacent frames with no jump, and holds where the reversal ends.
// With reverse 0 (the default) it holds the last frame, as before.
export function clipFrame(frame, frames, reverse = 0) {
  const last = Math.max(0, frames - 1);
  const f = Math.max(0, Math.round(frame));
  if (f <= last) return f;
  const back = Math.min(f - last, Math.max(0, Math.min(Math.round(reverse), last)));
  return last - back;
}
