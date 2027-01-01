/** Old-build account recovery module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'forum_module',
    console: true,
    module: 'exploit/multi/{proto}/{product_slug}_recovery_bypass',
    title: '{product} {version} account recovery bypass',
    rank: 'good',
    options: [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host(s), see https://docs.metasploit.com/docs/using-metasploit/basics/using-metasploit.html' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' },
        { name: 'SSL', value: 'false', required: 'no', description: 'Use an encrypted connection' },
        { name: 'TARGETURI', value: '/forum/', required: 'yes', description: 'Path on the target' },
        { name: 'USERNAME', value: '{user}', required: 'yes', description: 'Account to sign in as' }
    ],
    checking: [
        '[*] {host}:{port} - Reading the {product} build number',
        '[*] {host}:{port} - Build {version}: comparing with published flaws'
    ],
    running: [
        '[*] {host}:{port} - Starting account recovery for {user}',
        '[*] {host}:{port} - The old build skips its ownership check'
    ],
    success: {
        session: [
            '[+] {host}:{port} - Signed in'
        ],
        credential: [
            '[+] {host}:{port} - New password set for {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record opened on {product}'
        ]
    }
});
