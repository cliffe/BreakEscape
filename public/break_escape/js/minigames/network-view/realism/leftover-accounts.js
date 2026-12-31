/** Left-open session module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'leftover_accounts',
    console: true,
    module: 'post/multi/gather/{product_slug}_open_session',
    title: '{product} signed-in session takeover',
    rank: 'normal',
    options: [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' }
    ],
    checking: [
        '[*] {host}:{port} - Listing sessions on {product}',
        '[*] {host}:{port} - Looking for one with nobody at it'
    ],
    running: [
        '[*] {host}:{port} - Attaching to the idle session of {user}'
    ],
    success: {
        session: [
            '[+] {host}:{port} - Now acting as {user}',
            '[+] {host}:{port} - Command shell session {session} opened'
        ],
        credential: [
            '[+] {host}:{port} - Found a saved sign-in for {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record open in the session'
        ]
    }
});
