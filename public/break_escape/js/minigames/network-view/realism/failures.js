/** One console line for each refusal code (DESIGN.md section 4). An attack file may override one with its own `failures`. */
export default Object.freeze({
    not_found: '[-] Unknown target',
    not_responding: '[-] {host}:{port} - Connection timed out',
    not_confirmed: '[-] Target not verified. Run check first.',
    false_positive: '[*] The target is not exploitable. {reason}',
    no_grant: '[-] This finding gives nothing to use. Try another finding.',
    fixed: '[*] The target is not exploitable. That vulnerability has been fixed.',
    wrong_class: '[*] Exploit failed: target does not have this vulnerability.',
    wrong_family: '[-] Exploit failed: wrong variant.',
    wrong_product: '[-] Exploit aborted: target is {product}.',
    wrong_version: '[-] Exploit aborted: version {version} not affected.',
    need_unmet: '[-] Exploit failed: {need}',
    no_answer: '[-] Connection reset. Try again.'
});

/**
 * A framework run that failed (framework-console.js): the tool's failure code and message by refusal code.
 * `<f>` is the finding's alias, `<p>` the product and version the page shows.
 */
const failure = (code, message) => Object.freeze({ code, message });
export const RUN_FAILURES = Object.freeze({
    not_found: failure('bad-config', 'No such target.'),
    not_responding: failure('unreachable', 'The connection timed out.'),
    not_confirmed: failure('unknown', '<f> has not been checked. Run check first.'),
    false_positive: failure('not-vulnerable', '<f> is not exploitable. <reason>'),
    no_grant: failure('no-access', '<f> gives nothing to use.'),
    fixed: failure('not-vulnerable', '<f> on <p> has been fixed.'),
    wrong_class: failure('not-vulnerable', '<f> on <p> is not the kind of vulnerability this module targets.'),
    wrong_family: failure('not-vulnerable', '<f> on <p> is a different variant from the one this module targets.'),
    wrong_product: failure('no-target', 'This module is for a different product. The target is <p>.'),
    wrong_version: failure('not-vulnerable', '<p> is not affected.'),
    need_unmet: failure('no-access', '<need>'),
    no_answer: failure('disconnected', 'The connection was reset. Run it again.')
});
export const UNKNOWN_RUN_FAILURE = failure('unknown', 'That did not work.');
