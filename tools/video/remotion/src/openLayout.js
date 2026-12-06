// ca_open logo card geometry (ca.logo): pure numbers, shared by CaOpen.tsx and tests/ca-open-logo.test.mjs.
// docs/video/scripts/ca_product_trailer_script.md, "Title card": the logo replaces the mark, title and company line.
export const LOGO_RATIO = 3.773; // nominal width / height of brand/hacktivity-cyber-aware-logo-light-nav.svg
export const LOGO_W_DEFAULT = 778; // px at 1080 (min(w, h)), 5x the nominal 155.7 px
const unit = (w, h) => Math.max(1, Math.round(Math.min(w, h) / 540));
const snap16 = (v) => Math.round(v / 16) * 16;

/** Card and logo rectangles in output px. cfg = shot.ca ({ logo, logo_w, layout: { "<aspect>": { card_w } } }); lay = cfg.layout?.[aspect]. */
export function logoCardLayout({ w, h, cfg = {}, aspect }) {
  const u = unit(w, h), stacked = w <= h, lay = cfg.layout?.[aspect] || {};
  const logoW = Math.round(((cfg.logo_w ?? LOGO_W_DEFAULT) * Math.min(w, h)) / 1080);
  const logoH = Math.round(logoW / LOGO_RATIO);
  const pad = 8 * u, stripeH = 6 * u;
  const cardW = Math.round(w * (lay.card_w ?? (stacked ? 0.86 : 0.58)));
  const cardH = pad * 2 + logoH + 10 * u + stripeH;
  const cardX = Math.round((w - cardW) / 2), cardY = Math.round((h - cardH) / 2);
  // content area: from pad + 3u below the card top to stripe + 2u above its foot; the logo is centred in it
  const contentTop = cardY + pad + 3 * u, contentBottom = cardY + cardH - stripeH - 2 * u;
  const logoTop = Math.round((contentTop + contentBottom - logoH) / 2);
  const logoLeft = snap16(cardX + (cardW - logoW) / 2);
  return { u, stacked, logoW, logoH, pad, stripeH, cardW, cardH, cardX, cardY, logoLeft, logoTop };
}
