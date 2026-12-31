/** Published-flaw module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'missing_updates',
    console: true,
    module: 'exploit/multi/{proto}/{product_slug}_published_flaw',
    title: '{product} {version} published flaw',
    rank: 'great',
    options: [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' },
        { name: 'SSL', value: 'false', required: 'no', description: 'Use an encrypted connection' },
        { name: 'TARGETURI', value: '/', required: 'yes', description: 'Path on the target' },
        { name: 'LHOST', value: '10.20.0.5', required: 'yes', description: 'The address the target connects back to' },
        { name: 'LPORT', value: '4444', required: 'yes', description: 'Port to listen on' }
    ],
    checking: [
        '[*] {host}:{port} - Reading the version banner',
        '[*] {host}:{port} - {product} {version}: comparing with published flaws'
    ],
    running: [
        '[*] Started listener on 10.20.0.5:4444',
        '[*] {host}:{port} - Running the published-flaw module against {product} {version}',
        '[*] {host}:{port} - Waiting for the target to answer'
    ],
    success: {
        session: [
            '[+] {host}:{port} - The target answered',
            '[+] {host}:{port} - Command shell session {session} opened'
        ],
        credential: [
            '[+] {host}:{port} - Read a saved sign-in for {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record read from {product}'
        ]
    }
});
