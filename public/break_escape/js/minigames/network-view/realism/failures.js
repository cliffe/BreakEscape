/** One console line for each refusal code (DESIGN.md section 4). An attack file may override one with its own `failures`. */
export default Object.freeze({
    not_found: '[-] Unknown target',
    not_responding: '[-] {host}:{port} - Connection timed out',
    not_confirmed: '[-] Target not verified. Run check first.',
    false_positive: '[-] The target is not exploitable. {reason}',
    no_grant: '[-] This finding gives nothing to use. Try another finding.',
    fixed: '[-] The target is not exploitable. That vulnerability has been fixed.',
    wrong_class: '[-] Exploit failed: target does not have this weakness.',
    wrong_family: '[-] Exploit failed: wrong variant.',
    wrong_product: '[-] Exploit aborted: target is {product}.',
    wrong_version: '[-] Exploit aborted: version {version} not affected.',
    need_unmet: '[-] Exploit failed: {need}',
    no_answer: '[-] Connection reset. Try again.'
});
