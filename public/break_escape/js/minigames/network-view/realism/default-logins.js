/** Factory sign-in module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'default_logins',
    console: true,
    module: 'auxiliary/scanner/{proto}/{product_slug}_login',
    title: '{product} factory account sign-in',
    rank: 'excellent',
    options: [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host(s), see https://docs.metasploit.com/docs/using-metasploit/basics/using-metasploit.html' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' },
        { name: 'SSL', value: 'false', required: 'no', description: 'Use an encrypted connection' },
        { name: 'TARGETURI', value: '/admin/', required: 'yes', description: 'Path on the target' },
        { name: 'USERNAME', value: 'admin', required: 'yes', description: 'Account to sign in as' }
    ],
    checking: [
        '[*] {host}:{port} - Reading the {product} sign-in page',
        '[*] {host}:{port} - Comparing with the factory account list'
    ],
    running: [
        '[*] {host}:{port} - Signing in to {product} as {user}',
        '[*] {host}:{port} - Factory login not changed'
    ],
    success: {
        session: [
            '[+] {host}:{port} - Signed in with the factory login'
        ],
        credential: [
            '[+] {host}:{port} - Sign-in accepted for {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record opened on {product}'
        ]
    }
});
