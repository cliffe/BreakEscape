// Does a mask draw in this aspect? mask.aspects (optional array of "16:9" | "9:16" | "1:1"); absent means every aspect. Plain JS so node tests can import it.
export function maskInAspect(mask, aspect) {
  return !Array.isArray(mask?.aspects) || mask.aspects.includes(aspect);
}
