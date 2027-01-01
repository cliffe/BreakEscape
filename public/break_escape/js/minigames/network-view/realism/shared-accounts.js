/** Team-account sign-in module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'shared_accounts',
    console: true,
    module: 'auxiliary/scanner/{proto}/{product_slug}_team_login',
    title: '{product} team account sign-in',
    rank: 'normal',
    options: [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host(s), see https://docs.metasploit.com/docs/using-metasploit/basics/using-metasploit.html' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' },
        { name: 'USERNAME', value: '{user}', required: 'yes', description: 'Account to sign in as' }
    ],
    checking: [
        '[*] {host}:{port} - Checking who signs in to {product}',
        '[*] {host}:{port} - Looking for one name used by many'
    ],
    running: [
        '[*] {host}:{port} - Signing in as {user}',
        '[*] {host}:{port} - Joining the other users of this account'
    ],
    success: {
        session: [
            '[+] {host}:{port} - Signed in with the shared password'
        ],
        credential: [
            '[+] {host}:{port} - Team sign-in works for {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record opened as {user}'
        ]
    }
});
