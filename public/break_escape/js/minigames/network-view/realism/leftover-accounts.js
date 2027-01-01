/** Leaver-account sign-in module. Display text only: a simulation, nothing is sent anywhere. */
export default Object.freeze({
    id: 'leftover_accounts',
    console: true,
    module: 'auxiliary/scanner/{proto}/{product_slug}_leaver_login',
    title: '{product} leaver account sign-in',
    rank: 'normal',
    options: [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host(s), see https://docs.metasploit.com/docs/using-metasploit/basics/using-metasploit.html' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' },
        { name: 'USERNAME', value: '{user}', required: 'yes', description: 'Account to sign in as' }
    ],
    checking: [
        '[*] {host}:{port} - Reading the account list of {product}',
        '[*] {host}:{port} - Looking for someone who has left'
    ],
    running: [
        '[*] {host}:{port} - Signing in as {user}',
        '[*] {host}:{port} - This person has left, but the account was never closed'
    ],
    success: {
        session: [
            '[+] {host}:{port} - Signed in with the leftover account'
        ],
        credential: [
            '[+] {host}:{port} - Sign-in accepted for {user}',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] {host}:{port} - Record opened as {user}'
        ]
    }
});
