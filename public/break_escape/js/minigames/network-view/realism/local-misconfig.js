/** Local misconfiguration: a signed-in user becomes admin. Display text only: a simulation, nothing runs. */
export default Object.freeze({
    id: 'local_misconfig',
    console: true,
    local: true,
    module: 'exploit/multi/local/setup_mistake_admin',
    title: 'Local setup mistake to admin',
    rank: 'normal',
    options: [],
    checking: [
        '[*] Looking at the setup from the open session'
    ],
    running: [
        '[*] Using the setup mistake from the open session'
    ],
    success: {
        session: [
            '[+] Admin session opened'
        ],
        credential: [
            '[+] Admin sign-in found',
            '[*] Saved to creds.'
        ],
        record: [
            '[+] Record opened'
        ]
    }
});
