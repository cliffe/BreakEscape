/** Plain-text capture module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'read_in_clear',
    console: true,
    module: 'auxiliary/sniffer/{product_slug}_cleartext_login',
    title: '{product} unencrypted sign-in capture',
    rank: 'normal',
    options: [
        { name: 'INTERFACE', value: 'wlan0', required: 'yes', description: 'Adapter to listen with' },
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' }
    ],
    checking: [
        '[*] {host}:{port} - Checking whether {product} encrypts sign-ins'
    ],
    running: [
        '[*] Listening on wlan0',
        '[*] {host}:{port} - Waiting for someone to sign in',
        '[*] {host}:{port} - Sign-in form seen in plain text'
    ],
    success: {
        session: [
            '[+] {host}:{port} - Signed in with the captured login of {user}',
            '[+] {host}:{port} - Command shell session {session} opened'
        ],
        credential: [
            '[+] {host}:{port} - Captured the sign-in of {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record seen in the traffic'
        ]
    }
});
