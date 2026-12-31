/**
 * Fills `{host}`, `{port}`, `{product}`, `{product_slug}`, `{version}`, `{advisory}`, `{user}`,
 * `{session}`, `{reason}` and `{need}` in a display line. A missing or unusable value becomes the
 * plain word below, so no line ever shows a bare placeholder. Never throws.
 */
export const FALLBACKS = Object.freeze({
    host: 'target',
    port: '0',
    product: 'unknown service',
    product_slug: 'service',
    version: '(unknown version)',
    advisory: 'no advisory id',
    user: 'unknown user',
    session: '1',
    reason: '',
    need: 'something is still missing.'
});

function text(value) {
    if (typeof value === 'string') return value.trim();
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

/** A product name as one segment of a module path: "Brackley ShareServe" -> "brackley_shareserve". */
export function slug(product) {
    return text(product).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function fill(template, values) {
    const v = values && typeof values === 'object' ? values : {};
    return text(template).replace(/\{([a-z_]+)\}/g, (whole, key) => {
        if (!Object.prototype.hasOwnProperty.call(FALLBACKS, key)) return '';
        const found = key === 'product_slug' ? slug(v.product) : text(v[key]);
        return found || FALLBACKS[key];
    }).trim();
}
