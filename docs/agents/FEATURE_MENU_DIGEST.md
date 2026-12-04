# Feature menu digest

**Status:** all six areas written by Haiku readers on 4 Dec 2026 (access and networks; physical and covert devices; story and flow; office life; social engineering). Each section lists what its reader did not read in full. Engine behaviour is taken from docs and file headers, and mission use from grep, so check a field in a demo scenario before relying on it.

Pointers below are `docs/ACCESS_AND_NETWORKS.md` line numbers (`ANDOC:`) unless a path is given. Quoted field names are scenario JSON keys. Demo scenarios are the doc's own "Shown in" lines. Mission use (m01 to m10) was only checked by the doc's text search, so treat it as a lower bound.

## Access and identity

- **Identities and credentials on NPCs** (A1, ANDOC:85)
  - Verb: the player finds an NPC's login or card and carries it on.
  - Uses: a staff account or badge the player can copy, guess or reuse.
  - Demo: `test_access_doors` (cards), `test_access_signin` (accounts). Legacy `rfidCard` used by m03 to m10.
  - Caveats: `cloneable` is authored by no scenario. `creds`, `role`, `awareness` are never sent to the browser. Server-enforced.
  - Authoring: `creds.username`, `creds.password`, `creds.card`, `role`, `staff` on room NPCs (ANDOC:~95-110).
- **Door and object access lists** (A2, ANDOC:117)
  - Verb: the player opens a door with a card that belongs to someone the list admits.
  - Uses: an rfid door that needs a particular role or person, so a copy of the right card matters.
  - Demo: `test_access_doors`. Server-enforced (`rfid_lock_passes?`, ANDOC:131).
  - Authoring: `access: {roles, people}`, `acceptsUIDOnly`, `requires`, `lockType: "rfid"` (validator rejects an rfid lock with neither `requires` nor `access`).
- **Card copying recorded on the server** (A3, ANDOC:145)
  - Verb: the player stands by an NPC or loose keycard, scans with `rfid_cloner`, saves the copy.
  - Uses: a copy is only as good as its source. Cards with `cloneable: false` refuse. A DESFire copy is UID-only.
  - Demo: `test_access_doors`, `test_clone_left_card`. Also in m03 to m10 (legacy).
  - Caveats: server-recorded; a copy counts only while a cloner is held.
  - Authoring: `rfid_cloner` item, `POST /clone_card`.
- **Sign-in PCs and the account picker** (A4, ANDOC:167)
  - Verb: the player clicks a PC, sees account tiles, picks one, types a password or a sticky note supplies it.
  - Uses: the password is the lock. A written-down password (`habits.writesDown`) is the discoverable clue.
  - Demo: `test_access_signin`. Also `test_access_sessions`, `lab_physical_pentest`.
  - Authoring: object `lockType: "login"`, `access`, `loginPicker` (`"accounts"`, `"known"`, `false`), `postitNote`, `showPostit`, `owner`, `policy`, `host`. Validator: no `|` in PC id; `triggerOnInteract` on a sign-in PC is an error.
- **Account profiles** (A5, ANDOC:198)
  - Verb: the player signs in as an account and sees that account's desktop files, then copies or moves them.
  - Uses: loot that only appears once the right account is in.
  - Demo: `test_access_signin` (copy-only and move-only files). Server-served through `GET /container` against a held session.
  - Authoring: top-level `accountProfiles.<id>.for` and `.contents`; item `transfer` (`copy`, `move`, `both`, default `both`).
- **Sessions: sign-in, claim, lock, logout** (A6, ANDOC:226)
  - Verb: the player types a password, claims an owner's open screen, locks or signs out.
  - Uses: a claimed screen is free access, with the risk the owner comes back. Owner-who-never-leaves refuses a claim by design.
  - Demo: `test_access_sessions`. Server-enforced (`claim_login_session!`).
  - Caveats: a reload ends claimed sessions (owners back at their desks). Claims are refused through a foothold.
  - Authoring: no scenario field of its own; it is driven by the PC and owner settings in A7 and A8.
- **PC policies** (A7, ANDOC:255)
  - Verb: the player gets locked out after wrong passwords, or meets a PC that always locks when its owner leaves.
  - Uses: an attempt budget (guessing risk). Lockouts last the whole mission (ANDOC:283 area; "Known limits" in A7).
  - Demo: `test_access_signin` (best), `test_access_sessions`, `demo_access_tour`.
  - Authoring: top-level `policies.<name>` with `autoLockMin` (game minutes; 0 locks on leave, null none), `maxAttempts`; `defaultPolicy`; object `policy`.
- **Workstation lock behaviour** (A8, ANDOC:283)
  - Verb: the player waits for staff to walk off, then decides whether to claim the open screen.
  - Uses: the owner's habit is the odds. Deterministic order of rules (ANDOC:~300, `decideLocked`).
  - Demo: `demo_access_tour` (best, `lockChance`), `test_access_habits`, `test_npc_needs`.
  - Authoring: object `workstation`, `owner`, `locksScreenOnLeave`, `lockChance` (0 to 1), `autoLockSeconds`. NPC `habits.screen`, `habits.locksScreen`. Validator warns `lockChance` outside 0 to 1 on a sign-in PC.
- **Awareness presets and habits** (A9, ANDOC:313)
  - Verb: the player reads the habits of a careless or careful person (sticky notes, open screens, held doors).
  - Uses: `low`, `medium`, `high` presets fill habits. `password` is a validator claim only; no runtime effect.
  - Demo: `test_access_habits` (best).
  - Authoring: NPC `awareness`, `habits.locksScreen`, `habits.writesDown`, `habits.password`, `habits.passwordPattern`, `habits.holdsDoors`. Presets in `lib/break_escape/npc_habits.rb:32` (ANDOC:335).
- **Work resources, frustration, workarounds** (A10, ANDOC:350)
  - Verb: the player notices staff are blocked (a share is down, a printer is off) and sees what they do about it.
  - Uses: a worker who writes their password down, props a door, borrows a desk, or shares a login. Exploitable by design.
  - Demo: `test_access_work` (best; all five workaround kinds). `lab_physical_pentest` (`prop_door`, `writes_down`).
  - Authoring: top-level `resources.<id>` (`kind`, `offWhen`, `object`, `access`), `roles.<r>.workNeeds`, `frustration`, `workarounds`; NPC `needs.work`, `needsHome`.
  - Caveats: frustration pace is server-checked; the needs loop is client-side.
- **USB policy** (A10b, ANDOC:386)
  - Verb: the player's stick is refused at a port, or a staff member is refused a stick.
  - Uses: the device the player needs is blocked by policy; a `storage_blocked` policy still takes an `hid` device (keyboard-style implant).
  - Demo: `test_access_work` (three policies). Also `test_access_social`, `test_access_networks`.
  - Authoring: `policies.<p>.usb` (`allowed`, `storage_blocked`, `blocked`), item `usbClass` (`storage`, `hid`), object `policy`. Server refuses implants and plants (`422 usb_refused`).
- **Social media feeds** (A11, ANDOC:411)
  - Verb: the player reads an NPC's profile on OSINT or a Friendface phone and learns a fact.
  - Uses: a post can carry a fact (a pet name) that feeds a guessable password (A21).
  - Demo: `test_access_social` (only shipped user; `phone_friendface` item is used only there).
  - Authoring: NPC `feed` (`site`, `person`, `posts[]` with `id`, `text`, `fact`), `phone`, `socialUse`, `needs.social_media`, policy `social`.
- **Gated doors** (A12, ANDOC:444)
  - Verb: the player follows a guard through a door that shuts again, or wears a disguise, or shows a card.
  - Uses: tailgating (risk of being seen, timing). Good for an opposition moment without a lock.
  - Demo: `lab_physical_pentest` (best: Len's gate, `playerMayPassIf: courier_ready`, `creditOnPass`, `closeDoor`). Also `test_gate_tailgate`.
  - Authoring: `rooms.<room>.doors[].gate` (`openFor`, `openRadius` default 56, `holdMs` default 2500, `playerMayPassIf`, `noHold`, `creditOnPass`, `sound`), NPC eventMapping `closeDoor`.
  - Caveats: north and south doors only. Server split only when `playerMayPassIf` is server-owned or the scenario has an `rfid_cloner` (`game.rb:277`). Otherwise client-only. Validator errors if the gate sits on the door out of the locked room or the door has an `access` list.
- **Wearables and disguises** (A13, ANDOC:511)
  - Verb: the player puts on a hi-vis vest or costume and walks past a guard.
  - Uses: an `unseenOnly` disguise is meant to fail when watched, but that check is client-only.
  - Demo: `test_wearable` (best), `lab_physical_pentest`, `test_gate_tailgate`.
  - Authoring: item `wearable` (`costume`, `global`, `unseenOnly`, `seenBy.ignore`), top-level `disguises`, actions `set_costume`, `wear`, `take_off`.
  - Caveats: `unseenOnly` is not enforced by the server (ANDOC:~560).
- **Declared grants** (A14, ANDOC:565)
  - Verb: the player claims an item the scenario declared (a timer or interaction gives it).
  - Uses: plumbing for item handovers. Not a lock.
  - Demo: `test_capture_log`, `test_gate_tailgate`.
  - Caveats: no trigger check; a grant is claimable from second one. Give secrets through NPC `itemsHeld` or ink `#give_item` instead (ANDOC:~600).
- **Credential keyring** (A15, ANDOC:609)
  - Verb: the player signs in at a PC with a saved connection, invite or token they earned, without typing a password.
  - Uses: a proof-based reward (the player holds the right file or was logged on a session), good for the "I earned the route in" moment. Tokens expire.
  - Demo: `test_access_keyring` (best), `demo_access_tour`.
  - Authoring: top-level `credentials.<id>` (`kind`: `password`, `saved_connection`, `assist_invite`, `token`, `hash`; `account`; `proof`; `connectsTo`; `foundIn`; `expiresMin`), item `credential`, policy `accepts`, `remoteScreen`. Server-only registry.
- **Capture proof** (A16, ANDOC:671)
  - Verb: the player plants a device, drops an item or signs in, which the server records as proof.
  - Uses: a password is only revealed once the player did the thing (planting a stick, for example).
  - Demo: `lab_physical_pentest` (best), `test_access_devices`, `test_capture_log`.
  - Authoring: NPC `captureProof: [{ planted, on }, { dropped }, { session }]`, or the `addCapture.proof` shorthand; `social.captures.revealSecret`.
- **Item plants, hiding spots, holder items** (A17, ANDOC:698)
  - Verb: the player puts a kit item into an object (`requiresItem`) or tucks a `hideable` device into a plant.
  - Uses: a kit gate (the right tool), and a hidden implant that waits for later.
  - Demo: `lab_physical_pentest` (best), `demo_access_tour`, `test_access_devices`.
  - Authoring: object `requiresItem`, `consumesItem`, `requiresItemHint`; item `hideable` (`rooms`, `spots`, `device`, `overlay`, `confirm`), item `holds` and `storeIn`. Full tables in `README_scenario_design.md` 905-1003 and 1154-1182 (not read).
- **Privilege on a session** (A18, ANDOC:716)
  - Verb: the player gets an admin session at a PC and opens profiles or overrides a USB refusal.
  - Uses: escalation. Caveat from the doc: an admin path disarms the USB lesson on that PC (ANDOC:~745).
  - Demo: `test_ops_privilege` (best), `test_ops_access`.
  - Authoring: NPC `creds.admin: true`; object `portOf` on a governed USB port; item `needs.session` on a weakness. Validator `scripts/validate_privilege.rb`.
- **Cached accounts and the collect** (A19, ANDOC:752)
  - Verb: the player presses "Cached accounts" on an admin desktop and receives hash records, not passwords.
  - Uses: cached accounts can require a borrow first. The hash then needs cracking (A21).
  - Demo: `test_ops_privilege`.
  - Authoring: PC `cachedAccounts: [{ npc, after: "borrow" }]` (max 8), hash `proof: { harvested: <pcId> }`. Server-only.
- **Account kinds, domains, account-only accounts** (A20, ANDOC:773)
  - Verb: the player finds that one shared local admin password opens every PC it is reused on, while a PC with its own admin holds.
  - Uses: a teaching lever on password reuse.
  - Demo: `test_ops_privilege` (`it_room`).
  - Authoring: NPC `creds.accountKind` (`local`, `domain`), `localTo`, `domain`; NPC `accountOnly: true`; PC `domain`.
- **Hash records and the cracker** (A21, ANDOC:788)
  - Verb: the player picks facts already earned about an owner and presses Crack; the server decides by the password class.
  - Uses: a guess that needs the right intel. Strong passwords never yield (a deliberate lesson). Salted records wait in real time.
  - Demo: `test_ops_crack` (best).
  - Authoring: `credentials` with `kind: "hash"`, `account`, `proof` (`held` or `technique_card`), `salted`, `crackSeconds`, `crack` (`password`: `strong`, `guessable`, `reused`, `common`; `facts`; `difficulty`). Item `revealsFacts`, flag reward `grant_fact`. Validator `scripts/validate_cracking.rb`. A hash row needs a `capture_log` in the scenario.
  - Caveats: facts only from server-seen sources (items, start items, feed posts, flag rewards). Dialogue-only facts can never count.
- **Multi-factor sign-in** (A22, ANDOC:834)
  - Verb: the player needs a six-digit code from a held device, or taps a number on a held phone, or waits for an owner to approve a push.
  - Uses: the right password is not enough. Holding the owner's device or phone is the check. Good for "steal the phone" moments.
  - Demo: `test_ops_mfa` (only shipped user).
  - Authoring: policy `mfa` (`none`, `push`, `push_number_match`, `code`); item `code_device` (`owner`), `phone_friendface` with `owner`; NPC `habits.approvesPrompts`, `habits.promptPatience`; `creds.mfa: false` exempts an account.
  - Caveats: a `code_device` needs an object image. The placeholder at `public/break_escape/assets/objects/code_device.png` is a copy and needs real art (ANDOC:~840). Wall-clock timers, not game time.
- **Helpdesk reset and re-enrolment** (A23, ANDOC:901)
  - Verb: the player fills in an IT request form for a reset password or moves the second step to their own phone.
  - Uses: the recovery path is an attack surface. `none` rules are the bad case; `questions` and `callback` are the checks.
  - Demo: `test_ops_helpdesk` (only shipped user).
  - Authoring: top-level `helpdesks.<id>` (`npc`, `verify`: `none`, `questions`, `callback`; `questions`, `minCorrect`, `maxTries`, `resets`); `creds.recovery`, `creds.resetPassword`; item `helpdesk_form`; ink tag `#helpdesk_request:<deskId>`.
  - Caveats: accounts that are account-only or `local` are never reset.
- **Second step on any lock** (A25, ANDOC:1004)
  - Verb: the player passes the first factor (a key, a PIN) and then has to get a push approved, match a number, or enter a device code.
  - Uses: the same second step as A22 applied to a room, a container or an object. The player learns who holds the device.
  - Demo: `test_ops_lock_step` (only shipped user).
  - Authoring: `secondStep: { kind, owner }` on a room or object with `locked: true`. Valid lock types for push and number match are `password`, `pin`, `key`, `rfid`, `combination`, `cryptex`, `biometric`, `bluetooth`, `ble`. `code` only on `password` and `pin`. Validator `scripts/validate_lock_step.rb`.
  - Caveats: a propped door, an `unlock_door` flag reward and a flag reward on a gated object all skip the step (by design, ANDOC:~1000).

## Networking and PCs

- **Network jack and drop box** (N1, ANDOC:1054)
  - Verb: the player plugs a drop box into a wall port or patch panel.
  - Uses: a foothold on a network the player could not otherwise reach.
  - Demo: `test_access_networks` (best, 12 beats).
  - Authoring: object `networkJack: true`, `jackConfirm`, `plantedSprite`, `requiresItemHint`, `linkName`; item `rogueDevice: true` (takeable, with id); top-level `networks`.
  - Caveats: server-enforced; the jack must sit in a reachable, unlocked room.
- **Remote sign-in** (N2, ANDOC:1090)
  - Verb: from the network view the player signs in to a host reached by a foothold.
  - Uses: lateral movement inside the reachable network.
  - Demo: `test_access_networks` (policies `hardened`, `counted`, `kiosk_locked`, `nla`).
  - Authoring: policy `remote` (`allowed`, `blocked`), `remoteScreen` (`tiles`, `typed`).
- **Headless hosts** (N3, ANDOC:1120)
  - Verb: the player can reach a PC with no screen only through the network view.
  - Demo: `test_access_networks` (`door_box`).
  - Authoring: object `headless: true` with `lockType: "login"`.
- **File shares** (N4, ANDOC:1145)
  - Verb: the player opens a share on the network (open or access-listed) and takes files.
  - Demo: `test_access_networks` (best).
  - Authoring: top-level `resources.<id>` with `kind: "file_share"`, `network`, `access`, `contents`, `offWhen`.
- **Unplugging ends sessions** (N5, ANDOC:1184)
  - Verb: the player unplugs the drop box and all sessions through it end.
  - Authoring: none. Behaviour of any N1 jack.
- **Pivot via networkLinks** (N6, ANDOC:1200)
  - Verb: the player signs in to a host on one network and then reaches a second network through it.
  - Demo: `test_access_networks`, `test_access_keyring`, `demo_access_tour`.
  - Authoring: top-level `networkLinks: [["net_a", "net_b"]]`.
- **Outages** (N7, ANDOC:1221)
  - Verb: a network or share goes down while a global holds, and comes back when it clears.
  - Caveats: the global is client-synced, so this is a soft gate. Not a security boundary (ANDOC:~1240).
  - Authoring: `networks.<id>.offWhen`, `resources.<id>.offWhen`, object `offWhen`.
- **Wi-Fi join and rogue AP** (N8, ANDOC:1244)
  - Verb: the player joins a Wi-Fi network with a key, or plants a pocket rogue AP and reads its console.
  - Caveats: the rogue AP writes globals and reads log lines only. It never gives a foothold (by design). Its console is not live-tested (ANDOC:~1340).
  - Demo: `test_access_networks` (join), `test_access_devices` (rogue AP, full demo at `scenarios/test_access_devices/scenario.json.erb:85-215`).
  - Authoring: top-level `networks.<id>.wifi { ssid, psk }`; object `wifiAp`; object `wifiTwin`, `apScan`, `apPortal`, `apCaptureLog`.
- **Port security** (N9, ANDOC:1390)
  - Verb: the player finds a port that refuses the box and has to find another way.
  - Authoring: object `portSecurity: true`, `portSecurityMessage` (on a jack). Refusal only, no bypass.
- **Implants** (N10, ANDOC:1416)
  - Verb: the player plugs a keystroke injector into a PC the player holds a session on, or a dropped USB stick is picked up by an NPC.
  - Uses: BadUSB-style escalation. Needs a session at the keyboard (`needsSession`).
  - Demo: `test_access_networks` (BadUSB at `sam_pc`), `demo_access_tour`.
  - Authoring: action `grant_foothold` with `pc`, `needsSession`, `needsHeld`, `needsDropped`, `name`. Validator warns when the PC's USB policy refuses the device.
- **Patch panel** (N11, ANDOC:1449)
  - Verb: the player clicks a patch panel port and plants the box there.
  - Demo: `test_access_devices` (best).
  - Authoring: object `panelPorts: [{ port 1-24, label, desk, jack }]`; jack `panelOf`.
- **Resource and host rows in the network view** (N12, ANDOC:1477)
  - Verb: the player reads the network view listing hosts and shares they can reach.
  - Authoring: none beyond N2 and N4.
- **Discovery, hosts and services** (N13, ANDOC:1491)
  - Verb: the player sweeps a network to see what is on it, then scans a host for services.
  - Uses: information gathering. Hidden devices (a printer, a camera) show only after the sweep.
  - Demo: `test_ops_scan` (only shipped user).
  - Authoring: `networks.<id>.discovery: "scan"`, top-level `hosts.<id>` (`name`, `network`, `sprite`, `offWhen`, `services`). Service fields: `name`, `port`, `product`, `version`.
  - Caveats: sweep needs no tool. Discovery only governs what the view lists.
- **Findings: check and confirm** (N14, ANDOC:1515)
  - Verb: the player checks a service to list possible weaknesses, then confirms which are real.
  - Uses: a fair puzzle with decoys. A decoy tells the player why it is false.
  - Demo: `test_ops_findings` (only shipped user).
  - Authoring: service `weaknesses` and `decoys` (`id`, `class`, `severity`, `summary`, `needs`, `fixedIf`; decoy `falseBecause`). Max 4 each, 128 in the scenario. `realism` is not declared in the schema yet.
- **Technique cards and technique sessions** (N15, ANDOC:1532)
  - Verb: the player uses a technique card on a confirmed finding to get a session on the weak host or a saved connection.
  - Uses: the "found the right way in" payoff. Nothing is typed and no password is known.
  - Demo: `test_ops_access` (only shipped user).
  - Authoring: top-level `techniques.<id>` (`name`, `summary`, `worksOn` with `class`, `product`, `versions`); item type `technique_card` with `technique_card: "<id>"`; weakness `grants` (`session` or `credential`); `needs.session`.
  - Caveats: card fit is by class, product and listed version only. No skill check.
- **Terminal skin of the network view** (N16, ANDOC:1553)
  - Verb: the player types commands (`sweep`, `scan`, `check`, `confirm`, `signin`, `use`) into a prompt, or uses the same buttons as Panels.
  - Caveats: display only. Both skins send identical requests. The validator warns on control words in text (wording rule, ANDOC:~1575).
  - Demo: `test_ops_skin`.
  - Authoring: top-level `networkView.defaultSkin` (`gui` or `cli`); `networks.<id>.cli.range`; host `cli.address`; service `cli`; `realism` links to catalog entries in `config/break_escape/realism_catalog/`. Real advisory ids belong only in that catalog, never in scenario text.

## Physical security, covert devices and story mechanics



Pointers are `path:line` from the repo root. "Missions" is a text match (grep for the key or type anywhere in the scenario file), so treat it as a lower bound and check the file before relying on it. Scenario sets: m01 to m10 are `scenarios/m0N_*` and `m10_full_disclosure`; sis* are `scenarios/sis0N_*`; lab_* are `scenarios/lab_*`.

### 1. Physical security and covert devices

Shared thread: each feature here gives the player a second way through a lock, or a cost for taking one. A key or code that a friendly NPC hands over is still a chore. These features only earn their place where the player has a choice of method, or where being seen is a risk.

#### Lock types (keyed, PIN, password, RFID, biometric, login)

- **Lock types** (`LOCK_SCENARIO_GUIDE.md:36-91`)
  - Verb: find, match, guess or copy the thing that opens the lock.
  - Puzzle uses: `key` with `keyPins` (38-44), `pin` (54-59), `password` with `passwordHint` (61-69), `rfid` with `requires` as an array (71-76), `biometric` with `biometricMatchThreshold` (78-84), `bluetooth` (86-91; only `ceo_exfil` and `crypto1_captain_meow` use it, by text match).
  - Best demo: `lab_physical_pentest`. Keys: `cm_store_key` (`scenario.json.erb:3055-3058`, `difficulty: "easy"`) and `cm_deeds_key` (3582-3585, `"medium"`). PIN `7041` (3674-3675). RFID `cm_records_badge` (2919-2921), role list (3172-3173), `lw_comms_card` (3424-3425).
  - Missions: pin in m01, m02, m03, m05 to m10. Password in m01 to m03, m05 to m10. Biometric in m04, m05, m06, m09. RFID is in m03 to m10 for the cloner item.
  - Maturity: all shipped. A `keyPins` mismatch and a mismatched `opens_lock` are the two common failures (`LOCK_KEY_QUICK_START.md:261-270`).
  - Authoring: room `locked`, `lockType`, `requires`, `keyPins` (`LOCK_SCENARIO_GUIDE.md:5-17`).

#### Lockpicking

- Verb: pick a lock with no key. The minigame is a pin tumbler.
- Puzzle uses: a `lockType: "key"` lock whose key does not exist, with `"difficulty": "hard"` (`LOCK_SCENARIO_GUIDE.md:46-52`). The player needs a `type: "lockpick"` item. The `lockpick` check is type-only (`lab_physical_pentest/scenario.json.erb:65-66`, citing `game.rb:233`).
- Best demo: `lab_physical_pentest`, where `kit_lockpick` (line 67) is required kit so that a soft-lock cannot happen. Its own comment says the pick is required to close the engagement.
- Missions: the `lockpick` item appears in m01 to m10 (text match). The pick is also caught on sight: see the NPC sight entries below.
- Files: `LOCK_KEY_QUICK_START.md:91-100` (`js/minigames/lockpicking/`).
- Maturity: shipped. Difficulty is a label (`easy`, `medium`, `hard`). I found no skill level or tool quality in the docs (inferred: none).
- Fit: strong where a pick is a real choice against a key elsewhere. Weak as the only route, because a player with no pick is stuck.

#### Cloning (RFID cloner)

- Verb: scan a card with the `rfid_cloner`, carry the copy, present it at the reader.
- Puzzle uses: an NPC's badge can be copied where it lies (`LOCK_SCENARIO_GUIDE.md:158-170`, `rfidCard` on the NPC). The copy is the cost of getting close.
- Best demo: `lab_physical_pentest`. `kit_cloner` (`scenario.json.erb:1536-1540`). The clone flag is `cloner_held` (line 284, set at 1176 on `item_picked_up:rfid_cloner`). Melanie's spare card at `lw_comms_card` is "clone that where it lies" (3424-3426).
- Missions: `rfid_cloner` in m03 to m10 (text match). Also `demo_access_tour`, `test_access_doors`, `test_clone_left_card`.
- Maturity: shipped. Copy rules and the server-side record are in the access model work, not in these sources.
- Fit: good when the badge is in the player's path. It is a poor fit for a lock that only a copy should open, since the cloner is a single item the player must find.

#### Cracking (PIN, password and login)

- Verb: read a clue (a note, a dusted keypad, a sticky note) and type the result. Login screens take a password.
- Puzzle uses: `pin` codes can be written on a card or found through a dusted pad. The fingerprint kit (`kit_dust`, `scenario.json.erb:1550-1556`; `dustable: true` on the pad at 3676) reveals the digits. A login is `lockType: "login"` (lab 2615, 2660, 3106). `passwordHint` and `showHint` (`LOCK_SCENARIO_GUIDE.md:61-69`).
- Best demo: `lab_physical_pentest` (the dusted pad and the login screens). Also `test_access_signin`, `test_access_habits`.
- Missions: `fingerprint_kit` in m04 to m06 and m07 to m10 (text match). Password in m01 to m03, m05 to m10.
- Maturity: shipped. The note that lists the digits and not their order is an authored convention in the lab (comment near 1550-1551). The lab says the card stays the intended find.
- Fit: a guess that the player can make without finding the clue is a chance, not a puzzle, so pair the number with a source. Cracking needs a second route to matter.

#### Planted devices and footholds

- Verb: hide a device in a plant, or plug a drop box into a wall jack, then use its console.
- Puzzle uses: a rogue access point hidden in reception plants. The `hideable` block (`test_access_devices/scenario.json.erb:87-100`) sets `rooms`, `spots: "plants"`, `device: "planted_rogue_ap"` and `onHidden` (`set_global ap_planted`). A jack is an object with `networkJack: true` (lab 3338-3401; test 358-395). A drop box is `rogueDevice: true` (test 106). The lab rogue AP is at 1584-1620, with `hideable` at 1605-1607.
- Best demo: `lab_physical_pentest` (the drop box and the rogue AP), with `test_access_devices` as the fixture.
- Missions: none of m01 to m10 uses `hideable`, `networkJack` or `rogueDevice` (text match). They are used in the lab and `test_access_*`, `test_ops_*` and `demo_*` sets.
- Maturity: the access model plan header (`docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md:1-10`) says its server steps 1 to 4 were built and steps 5 to 9 and all of 9.3b were not, as of 2026-11-10. The lab already uses the hideable and jack fields, so the build has moved on (inferred). Check before relying on a field.
- Not built (plan section 12, `ACCESS_MODEL_SLICE_9_3_PLAN.md:1369-1521`): links through a pivot (12.1), outages (12.2), Wi-Fi (12.3), port security (12.4), implants (12.5). `portSecurity: true` on test jack 368 is a reserved field; I did not confirm it does anything.
- Fit: suits a reception-style "place the device, wait for the staff member" beat. High authoring cost: each device needs a capture, a console and a reason for the player to find it.
- Authoring pointer: `ACCESS_MODEL_SLICE_9_3_PLAN.md:176-192` (jack and rogue device fields), 259-300 (footholds and the link item).

#### Hiding spots and containers

- Verb: look in, take from, or hide a thing in a container, plant or spot.
- Puzzle uses: a locked container (briefcase, suitcase, safe) whose unlock launches the contents screen (`CONTAINER_MINIGAME_USAGE.md:14, 79-81`). Contents can be keys, notes and items (lines 36-66, the CEO briefcase example). A note opens the notes minigame and returns the player to the container (113-124).
- Best demo: `ceo_exfil` (cited by the doc at line 107). Also the lab's plants (`lab_physical_pentest` line 1750-1752: large plants are hiding spots by rule).
- Fit: a container is a delivery device for a reward, not an obstacle on its own. A player who has the key gets the contents at once. It works best as the place where a clue or key is kept after the player has earned the access.
- Maturity: shipped. The `takeable` container is taken whole only if `takeable` is set (`CONTAINER_MINIGAME_USAGE.md:13`).
- Authoring pointer: `CONTAINER_MINIGAME_USAGE.md:36-73` and `window.startContainerMinigame(containerItem, contents, isTakeable)` at line 26.

#### Gates and tailgating

- Verb: wait for a guard to open a door, then slip through before it shuts. Or wear the courier hi-vis (lab 2921 `lockedHint`).
- Puzzle uses: a `gate` on a door with `openFor`, `openRadius` (72 in the lab), `holdMs` (2500) and `playerMayPassIf` (lab 2007, `"courier_ready"`).
- Best demo: `lab_physical_pentest` (the gate at line 2007). Also `test_gate_tailgate` and `test_one_way_door`.
- Missions: `playerMayPassIf` appears in `eh_lodge`, `lab_physical_pentest`, and the `test_*` set. m10 has a `gate` only as an ink knot name (`m10_full_disclosure/scenario.json.erb:2307`), so no m-series mission uses the gate feature (text match).
- Maturity: the gate is in the lab and test fixtures, not in the main line. The gate's own docs are not in this section's sources.

#### Sight, catches and alarms (staying unseen)

- Verb: stay out of an NPC's view, or get caught picking a lock in front of one.
- Puzzle uses: `los` (`npc-los.js`; the config is on the NPC). `challengeOnSight` raises `player_spotted:<npcId>` (`npc-sight-challenge.js:1-30`), with `rooms`, `requireGlobal`, `skipIfGlobal` and `cooldown` (ms, default 10000). `lockpick-catch.js:1-16` stops a pick when a watching NPC has a `lockpick_used_in_view` mapping. `npc-sight-occlusion.js` lets walls, closed doors and tall props block sight.
- Best demo: `lab_physical_pentest` (line 2007 gate, `challengeOnSight` in the lab), `test_gate_tailgate`, `test_phone_calls`.
- Missions: `challengeOnSight` in m03, m04, m06 to m10 (text match). `lockpick_used_in_view` in m02, m03, m06, m08, m10. `player_spotted` in m03, m04, m06 to m10. Example: m03 `player_spotted:terry_mott` at `m03_ghost_in_the_machine/scenario.json.erb:1968-1969`, day and night versions.
- Maturity: shipped and tested. The sight state is per session, and a reload resets the cooldown.
- Fit: the strongest option for "staying unseen", because a challenge has a cost but not a lock. It needs both a sight cone and a reason to be in the room.

#### Cameras and alarms

- Not a device. Grep found no camera or alarm item type in `lab_physical_pentest` or `test_access_devices`. The only alarm-like objects are `fire_alarm_point` decoration (lab 956, 1980; intensity 0).
- The `camera` in m10 is set dressing: "Camera not wired. Do not wire it." (`m10_full_disclosure/scenario.json.erb:354`, and 481).
- `cctv-feeds.js:1-8` is the visualiser's CCTV wall. It shows room backgrounds and detects nothing.
- Fit: a planner can use a camera as a visible threat (the sight entry above). A camera that detects nothing is a prop, so say so in the scene. I did not check the engine for any other camera logic.

#### Authoring lessons from the lab's review

Source: `docs/achitechture/PHYSICAL_PENTEST_ACCESS_FOLLOWUP_PLAN_REVIEW_R1_LESSON.md`. I read its verdict (8-24) and the minor m11 item (380-395), and only skimmed the majors by heading (56-279).

- A "leave" that fires only when a screen locks misses the leave the student needs to see (M1, line 58). Check what event a clue actually hangs on.
- A captured password is likely to be typed at a locked screen once a student has it, so write the hint text for that state (M5, line 179).
- A toast shown as a modal opens is gone in about four seconds (M4, line 160).
- A reload restarts any `lockSequence`, and a lock sequence halves how often a leave happens (verdict, lines 13-16).
- `lockSequence` and `playerCollision` need authoring rules beyond the field list (m11, line 380).

### 2. Story and flow mechanics

Shipped missions already give a lock more than one answer. `m02_ransomed_trust/scenario.json.erb:71-72` lists three routes to one door: she opens it with `#unlock_door`, the player picks it while she is looking (`lockpick_used_in_view`), or the player knocks her out and takes her key. The planner's "work for it" option already exists there, so these features are for shaping consequences around a lock, not for replacing it.

#### Timed conversations

- Verb: listen. An NPC opens a chat on their own after a delay.
- Puzzle and story uses: an NPC approaches the player, or a scripted opening. `timedConversation: { delay, targetKnot }` on a person NPC (`TIMED_CONVERSATIONS.md:16-50`). Flow at 128-150.
- Demo: `m01_first_contact/scenario.json.erb:579` (text match). The doc's example is `test_npc_back`.
- Missions: m01 to m10, and most `lab_*` (text match).
- Maturity and caveats: one per NPC through this field, and a global timer checks once a second (`TIMED_CONVERSATIONS.md:351-355`). It has no wait for player input.
- Fit: pacing and reaction, not a barrier. It is weak as a lock because it cannot be refused.

#### NPC influence

- Verb: earn or lose a relationship. A popup shows the change.
- Uses: `VAR influence` in ink with `# influence_increased` or `# influence_decreased` tags (`NPC_INFLUENCE.md:9-44`). The doc shows thresholds for dialogue (lines 63-66, 98-99).
- Demo and missions: `m01_first_contact`, `m02_ransomed_trust`, `m03_ghost_in_the_machine`, `m08_the_mole`, `lab_social_engineering` (text match).
- Caveats: the doc covers only dialogue branches and the popup (`NPC_INFLUENCE.md:46-55`). I found no hook from influence to a lock (inferred from the doc, not checked in code).
- Fit: a visible cost of a choice with people, not a gate.

#### NPC item handover (`give_item`, container UI)

- Verb: take what an NPC offers, or take one item.
- Uses: `#give_item:<type>` (one item, immediately, `NPC_ITEM_GIVING_EXAMPLES.md:43-70`), or `#give_npc_inventory_items` for a filtered container screen (72-127). Player items are taken with the container UI, and `has_*` variables update (211-233).
- Demo: `lab_physical_pentest`, `lab_social_engineering`. Missions: `give_item` or `give_npc_inventory_items` in m02, m03, m04, m06 to m10 (text match). sis01 to sis03 also match.
- Caveats: this is the free key the planner wants to avoid. The doc's best practice list (250-258) says to check `has_*` variables before offering.
- Fit: use it for the reward after the work, not as the way past a lock.

#### Objectives and tasks

- Verb: do the next step. Tasks and aims show progress.
- Uses: `#unlock_task`, `#complete_task`, `#unlock_aim` (ink tags, `OBJECTIVES_AND_TASKS_GUIDE.md:86-93`). Task statuses are `active`, `locked` and `completed` (94-100). Event patterns `objective_task_completed:<id>` and `objective_aim_completed:<id>` drive NPC mappings (122-130).
- Demo: `lab_physical_pentest`. Missions: complete or unlock task in m04, m07, m08, m09; `unlock_aim` in m03 (text match). sis01 and sis02 also match.
- Fit: a record of what the player has finished. It does not stop a player. Use it to show progress.

#### Global variables

- Verb: none. The player's earlier choices shape a later NPC's options.
- Uses: declared in the scenario JSON, the recommended method (`GLOBAL_VARIABLES.md:49-72`). Used in ink conditionals (88-119). Syncs at three points (151-168): after a choice, before a conversation opens, and on story load.
- Demo: `npc-sprite-test2` and its `equipment-officer` (`GLOBAL_VARIABLES.md:214-252`). Missions: most m-series files (text match).
- Caveats: the sync rules matter. A global that is not synced can give a conditional choice the wrong state.
- Fit: the memory that makes "you did X earlier" work. It is the backbone for any consequence.

#### Flag rewards and mapped unlocks (`unlock_door`)

- Verb: finish a task, and a room opens.
- Uses: an `unlock_door` flag reward opens the room it names (F18, `FINALE_ENGINE_UNLOCKS_SILENCE.md:7-15`). An NPC eventMapping `unlockDoor` (F19, 16-26). The room opens by consequence of the work, not by a key.
- Demo: `lab_physical_pentest`. Missions: `unlock_door` in m02 and m06 (text match).
- Caveats: `unlockDoor` trusts the client that the event fired. The server checks only that the NPC has a mapping naming that room. The door event is `door_unlocked_by_npc`, not `door_unlocked` (`FINALE_ENGINE_UNLOCKS_SILENCE.md:73-80`).
- Fit: strong for "the door opens when the work is done". Do not treat it as tamper-proof.

#### Forced calls and closing credits (F14)

- Verb: take a call, answer, and keep it. A forced call re-rings the player.
- Uses: a resumable forced phone call and a computed closing card with per-person credits (`FINALE_ENGINE_TRIAL_CALLS_CREDITS.md:5-73`).
- Demo: the trial scenario named in that doc. Missions: forced or resume calls in m01, m03, m04, m06, m09, m10 and sis01 and sis02 (text match).
- Caveats: a re-ring ends any open minigame. A reload does not re-ring by itself. Credit conditions are JavaScript (`new Function`), and the validator does not check the `closingCard` keys (`FINALE_ENGINE_TRIAL_CALLS_CREDITS.md:123-131`).
- Fit: an interruption set-piece, not a choice with a cost.

#### Knock-out immunity (`koImmune`)

- Verb: do not fight. A rival cannot be knocked out.
- Uses: `"koImmune": true` on an NPC (`FINALE_ENGINE_TRIAL_KO_COUNTDOWN.md:14-27`, 43-50). The doc says to drop the KO mapping (`npc_ko:<id>`), `taskOnKO` and `globalVarOnKO` on that NPC, because none of them can fire.
- Demo: `m09_digital_archaeology` (line 1125) and `m10_full_disclosure` (line 1145). Missions: those two.
- Fit: removes the violent route for one NPC. Use it when the lock is the only way in, and say so in the scene.

#### Voiced calls (F17, F20)

- Verb: listen to a call that is read aloud.
- Uses: each NPC line in a call plays TTS as the bubble appears. Player and narrator lines are not voiced (`FINALE_ENGINE_VOICED_CALLS.md:19-30`).
- Caveats: with no clip, the call carries on silently (line 25 area). The lines wait for the clip, and a click skips the current line. Missions and usage: not checked.
- Fit: presentation for calls, not a puzzle feature. Needs the voice work done first.

#### Doom bar

- Verb: choose with a cost. Each step adds to a shared level.
- Uses: a top-level `doom` plain object opts in (`showcase_doom_bar/scenario.json.erb:57`; `doom-bar.js:1-8`). The server owns the level and the runtime only shows it. Thresholds fire `doom_threshold:<id>` events. Effects run once. `doom-bar.js:25` sets `TICK_MS = 60000`.
- Demo: `showcase_doom_bar` and `showcase_doom_bar_case` (the doc sheet name is in the scenario header, line 1).
- Missions: none of m01 to m10, `sis*` or `lab_*` has a `doom` key (text match).
- Caveats: the server is the only source of the level. Sources and thresholds must be authored and tested with the server, not only in the browser.
- Fit: a pressure clock for choices with a cost, such as time or being seen. High authoring cost.

#### Deduction board

- Verb: link facts on a case board and give verdicts.
- Uses: opt-in when the scenario has `social.deduction` (`deduction-runtime.js:7-8`). The server holds the case. The truth is not computed until a reveal has merged (`deduction-runtime.js:17-19`).
- Demo: `showcase_deduction_board`, `showcase_deduction_kit`, `showcase_deduction_verdicts`. Also `eh_lodge`, `test_social_deduction_a` to `d`.
- Missions: none of m01 to m10 (text match).
- Fit: a case-solving puzzle beside the locks, not a lock. Verdicts are the choice with a cost, but the sources do not say how wrong verdicts are graded. High authoring cost.

### Quick picker

Authoring cost is my judgement from the pointers above, not measured. "Demo" is the best-fit scenario named in the sections above.

| Feature | Player verb | Fits when | Authoring cost | Demo scenario |
|---|---|---|---|---|
| Lock types (key, PIN, password, RFID) | find, match, guess | the clue sits where the player must look | low | `lab_physical_pentest` |
| Lockpicking | pick a lock | a pick is a real alternative to a key | low | `lab_physical_pentest` |
| RFID cloning | copy a badge | the badge is on the player's path | med | `lab_physical_pentest` |
| Fingerprint dusting | reveal digits | a keypad must be found and read | low | `lab_physical_pentest` |
| Hidden device and jack | place and connect | a staff trap or foothold is the plan | high | `test_access_devices` |
| Container | open and take | the contents are a reward, not a gate | low | `ceo_exfil` |
| Gate and tailgate | wait, slip through | a guard's routine is the opposition | med | `lab_physical_pentest` |
| Sight challenge, lockpick catch | stay unseen | being seen is the risk | med | `lab_physical_pentest`, `test_gate_tailgate` |
| Timed conversation | listen | an NPC should approach | low | `m01_first_contact` |
| Influence | build trust | a relationship should show | low | `m01_first_contact` |
| NPC handover | take | the reward follows the work | low | `m02_ransomed_trust` |
| Objectives and tasks | finish the next step | progress needs a record | med | `m07_architects_gambit` |
| Global variables | none | earlier choices must carry on | low | `m02_ransomed_trust` |
| Flag reward, `unlock_door` | none | the room opens on finished work | low | `m02_ransomed_trust` |
| Forced call | answer | a story interruption | med | `m01_first_contact` |
| KO immunity | do not fight | one rival must not be beaten | low | `m09_digital_archaeology` |
| Doom bar | choose with a cost | a shared meter of consequences | high | `showcase_doom_bar` |
| Deduction board | link facts, verdict | the puzzle is a case, not a lock | high | `showcase_deduction_board` |

## Office life, NPC behaviour and social engineering



### Section 1: Office life and NPC behaviour

Read for: a planner who wants a building that feels staffed, where people queue, talk and leave, and where a few of those moments give the player something to do. Office life never gates a required step (SKILL.md, standing rule 1, `.claude/skills/mission-office-life/SKILL.md:27`). It is texture, optional openings and time pressure, not a lock. Campaign missions and sis missions keep `"npcThoughts": false` (SKILL.md:36), so `showPressingNeeds` and `actionIcons` do nothing there. Security windows must read from movement, barks, sounds and held items.

Current use on main, by grep (counts of keys in each `scenario.json.erb`, so a lower bound on what the content does): `needsHome` appears in m01 to m08 and m10 (m01 has three), sis missions have none. `officePresets` is on in m02 to m08 and m10 (m02 at `scenarios/m02_ransomed_trust/scenario.json.erb:626`). `npcThoughts: false` is on in every campaign and sis mission (m02 at `:589`). m02 has one needs source on main, `gary_mug` (`:2188`), a chatter block (`:3625`, `:3661`), an exchange (`:3667`), and a kettle, cooler and microwave each gated by `offWhen: "night_staff_attacked"` (`:3752` to `:3762`). `office_life/PLAN.md` says the full office-life build (V1 to V10 validators, new staff Ernesto Bautista and Hodan Warsame, a few posts and seats) was approved but not yet on main at the base commit. Tier 3 was chosen and kept small: two new ambient NPCs, no lever, no physical-pentest opening (`scenarios/m02_ransomed_trust/office_life/PLAN.md:19` to `:27`, section 4 at `:287`, section 5 at `:291`).

#### 1.1 Office presets (coffee, kettle, cooler, copier, microwave)

- **Player verb:** queue at a machine, wait for a pour, switch a wall socket off and watch the queue turn away.
- **Puzzle and story uses:** a timing or nuisance beat that opens nothing. The socket is a lever (`offWhen` on a power object), not a gate.
- **Demo and missions:** `office_life_showcase` (`scenarios/office_life_showcase/scenario.json.erb:9` `officePresets`; coffee at `:177`, socket `offWhen` at `:178`). m02 to m08, m10 declare presets.
- **Maturity and caveats:** shipped. Declare by base type name (`coffee_station`, `kettle`, `water_cooler`, `photocopier`), never with digits, or the object lands at a random spot (SKILL.md:150). Takeable, `lockType` and `decor: true` objects never gain one.
- **Authoring:** scenario `officePresets: true`; object `officeType` (for an object that is not a base name); `affordance.chatter`, `queue`, `useFrom` (SKILL.md:150 to :154).

#### 1.2 Needs and routines (NPC `needs`, `needsHome`, `needsRooms`, `needsPrivateTo`)

- **Player verb:** watch staff go to a machine, interrupt a walk by standing in their path (they stop and face you, `test_needs_sims/README.md:85`, step 7 under "How to watch it"), freeze a trip by opening a chat.
- **Puzzle and story uses:** mostly atmosphere. A need can make someone leave a post, which matters only if the player is counting on them being there. Story NPCs stay where the plot needs them (SKILL.md:68).
- **Demo and missions:** `test_needs_sims` (the full showcase, 15 beats, `scenarios/test_needs_sims/README.md:39`); `office_life_showcase`; m02 Gary's mug only; m03 to m08, m10 use `needsHome` on staff.
- **Maturity and caveats:** shipped. Needs run on a wall-clock needs clock that stops while the VM is open (SKILL.md:138). Only loaded rooms simulate; rooms load when the player opens the door. A reload resets levels to `initial` (SKILL.md:123). Campaign missions may not use `showPressingNeeds`.
- **Authoring:** NPC `needs` (`decayPerMin`, `urgentAt`, `initial`, `jitterPct`), `needsHome` (schema `:4881`), `needsRooms` (`:4894`), `needsAvoidRooms` (`:4895`), `needsPrivateTo` on rooms (`:4247`). Breaks: mapping on `room_entered:<room>` or `conversation_closed`, `delayMs` about 2000, `cooldown` 120 to 150 s (SKILL.md:120).

#### 1.3 Chatter pools and overhearing

- **Player verb:** overhear two staff talk while walking past, or walk in on a pair mid-line.
- **Puzzle and story uses:** flavour, and a hint that a person is busy or upset (a pool gated by `requireGlobal`, so it stops when a state changes, SKILL.md:168). Never contradicts a clue.
- **Demo and missions:** `office_life_showcase` (top-level `chatter` at `scenario.json.erb:14`); `test_needs_sims` (12 chatter blocks); m02 (`:3625`, `:3661`); m01 to m08 and m10 have 2 to 4 chatter blocks each.
- **Maturity and caveats:** shipped. One line, 40 characters at most, no `{ }` variables, no speaker prefix (SKILL.md:167). Lines carry through an open door at 40% and stop when it shuts (SKILL.md:189). Lines heard faintly do not set `heard_<knot>`. Campaign missions keep npcThoughts off, so pools are the only speech (a pair with a closed pool stands silent).
- **Authoring:** `chatter: { <pool>: [lines] }` or object form `{ lines, overhearRadius, requireGlobal }`; `affordance.chatter`. `overhearRadius` 360 covers a room, default 160 is narrow (SKILL.md:154).

#### 1.4 Exchanges (once-only two-NPC conversations)

- **Player verb:** be in earshot when two staff have a short exchange. It plays once per game.
- **Puzzle and story uses:** a story detail given away in passing, gated on the global that makes it true (for example `requireGlobal: "amara_opened_parcel"`).
- **Demo and missions:** `test_needs_sims` (`scenarios/test_needs_sims/scenario.json.erb:560`, `:705`, `:1249`); `office_life_showcase` (`:348`); m05 and m06 have 2 each, m01 to m04, m07 to m08, m10 have 1 each.
- **Maturity and caveats:** shipped (E7 to E9 fixed when lines are spent, `office_life/PLAN.md:11`). The first line must stand alone because the player may walk in on it. Heard only when a line was heard in full (`heard_<knot>`).
- **Authoring:** `exchanges: [{ with, knot, requireGlobal }]`, ink knot named in the knot (`ink/*.ink`). Ink knots must not leak or contradict a clue (SKILL.md:169).

#### 1.5 Player levers (magnet, desk phone, socket or breaker, dropped item)

- **Player verb:** drop an item (cake, mugs, a memo or a parcel) where a need-driven person will find it; ring a desk phone; switch off a socket or breaker; read a notice that starts a beat.
- **Puzzle and story uses:** the best case for "work for it" without locks. A lever opens lore, an optional task, or a side drawer, and never a critical-path door (SKILL.md:181). The `magnet` in the showcase draws staff to the cake (`scenarios/office_life_showcase/scenario.json.erb:48`, `"magnet": { "tempt": 45, "servings": 2, "perPerson": 1 }`).
- **Demo and missions:** `test_needs_sims` table (15 rows, `scenarios/test_needs_sims/README.md:39` to :73; rows 1 to 3 need the kitchen shut); `office_life_showcase`. m06 proves the magnet (`office_life/PLAN.md:287`). m02 has no lever (`PLAN.md:287`).
- **Maturity and caveats:** shipped, but several levers in the demo are test aids (Activity Board, `needsDebugOverlay`) that a mission must not copy (`test_needs_sims/README.md:72` to :73).
- **Authoring:** object `magnet`; `interests` on a needs NPC (`{ weight, noticeRooms }`, showcase `:374`); `offWhen` on a power object; `desk_phone_ring:<id>` event.

#### 1.6 Security windows (unlocked or left-open screens while an owner is away)

- **Player verb:** use a PC while its owner is away and its screen is open; see a locked screen as a steady blue dot and an open one as a breathing white dot (`test_needs_sims/README.md:59`, row 8).
- **Puzzle and story uses:** optional content only: a note, a side drawer, a print run. The owner's habit is the odds. Never a critical-path PC, a server room, a safe or a story-locked PC (SKILL.md:181).
- **Demo and missions:** `office_life_showcase` (Chidi `lockIfAwayOverSeconds: 10` at `scenario.json.erb:282`; `lockChance: 0` at `:309`, `:339`); `test_needs_sims` (`lockChance: 0.5` at `:218`); m03 (`scenarios/m03_ghost_in_the_machine/scenario.json.erb:831`) and m06 (`scenarios/m06_follow_the_money/scenario.json.erb:2098`, `lockChance: 0.2`) set `lockIfAwayOverSeconds`.
- **Maturity and caveats:** shipped. `lockIfAwayOverSeconds` is compared with the expected away time, not real time (SKILL.md:180); measure per trip. A screen-open window gives the player a free look, so pair it with a real reason not to: the owner's habit is what decides it.
- **Authoring:** NPC `habits.screen` (`lockChance` 0 to 1, `lockIfAwayOverSeconds`, `locksScreenOnLeave`); object `workstation`, `owner`. See also the access doc (`docs/ACCESS_AND_NETWORKS.md`, A8, ANDOC:283).

#### 1.7 Beat gate (keeping a story NPC at post)

- **Player verb:** none directly. The player finds the named person at their desk at the moment the story needs them, rather than walking in on an empty room.
- **Puzzle and story uses:** protects a scripted beat that needs a person at a spot. The alternative (`patrolOverride` on a needs NPC) is a known failure (SKILL.md:112, :139).
- **Demo and missions:** m02 plan (`office_life/PLAN.md`); m03 `wh_staff_upset` gate (SKILL.md:135, referenced). Not in the showcase.
- **Maturity and caveats:** engine supports `offWhen` on machines (`_isOff`, `npc-needs.js:830` to `:837`). Switching a machine off affects every NPC using it and any pair at it. Never put it on a `lockType: "login"` PC or a network host: the server refuses a sign-in with 403 "This PC is off" (SKILL.md:134). The gate global must be set earlier than the beat by the measured lead time.
- **Authoring:** object `offWhen` (`scripts/scenario-schema.json:5480`); mapped break `condition: "!globalVars.<npc>_beat"` (`:4973`). Stage 2 people table (SKILL.md:108).

#### 1.8 Poses (drink, use, phone, sit)

- **Player verb:** see a person sipping, typing or on a phone, or sitting in a chair.
- **Puzzle and story uses:** visual only. Helps a player read that a person is busy.
- **Demo and missions:** `office_life_showcase`; m02 uses stand-in atlases (`male_telecom_v2`, `female_telecom_v2`) until pose art is approved (SKILL.md:162).
- **Maturity and caveats:** shipped in code (`docs/achitechture/NPC_POSES.md:1`). Pose frames (`pose_drink_*`, `pose_use_*`, `pose_phone_*`) and seated frames are art, which needs the user's yes before PixelLab (SKILL.md:33, :162). Pose turns off with `"officeVisuals": false` (`NPC_POSES.md:16`). Not on in campaign missions unless the atlas has the frames.
- **Authoring:** object `pose` (`false` for none); NPC `poses`; seat `affordance.seat` (schema `:3983`).

#### 1.9 Door hearing and room tone

- **Player verb:** stand at a door to hear what is in a room before opening it, or walk in on a pair.
- **Puzzle and story uses:** tells the player who is in a room and whether they are talking, without a lock.
- **Demo and missions:** `test_needs_sims` (`scenario.json.erb:11` `roomTone`; faint chatter through doors, `test_needs_sims/README.md:272` to :285); `office_life_showcase` (`:10`). m02 plan asks for a listen-through check (SKILL.md:262).
- **Maturity and caveats:** shipped. A room's sounds play at full volume in the player's room and at 0.4 through a door to an adjacent room (`room-hearing.js`, SKILL.md:189). `roomTone` profile matches exact room types, map custom types with `roomToneTypes` (SKILL.md:190). Faint chatter can be turned off with `"faintChatter": false` (`test_needs_sims/README.md`, "Hearing chatter fade" item 7).
- **Authoring:** scenario `roomTone: true`, `faintChatter`; `overhearRadius`.

#### 1.10 Lighting variants for office rooms

- **Player verb:** see lights on or off as the mission's time of day changes.
- **Puzzle and story uses:** mood, and a visible act change. Motion-sensor rooms stay dark until entered (SKILL.md:188).
- **Demo and missions:** `office_life_showcase` (top-level `lighting` at `:12`; room `lighting` at `:95`, `:414`), `test_needs_sims`.
- **Maturity and caveats:** shipped; lighting itself is the mission-room-lighting skill's job (SKILL.md:187).
- **Authoring:** scenario `lighting: { enabled, defaultMode }`, room `lighting`.

#### Fit rules for a planner

- Office life is texture plus optional openings. Do not move a lock, key, PIN, card or flag to make a staff member do something (SKILL.md:28).
- Existing NPCs are mostly story-critical and stay in place. Only "free" NPCs may move, and at most two or three per mission (SKILL.md:69 to :82, D78 and D84 at :287 and :288).
- The sync budget is small: new globals and `heard_` keys count against a cap (SKILL.md:194). The showcase is over the caps on purpose (`test_needs_sims/README.md:11`).
- New speech must be TTS-voiceable scenario data (SKILL.md:31). Each pool line needs voice and a `SPOKEN_LINES.md` row.

### Section 2: Social engineering

Read for: a planner who wants the player to earn a credential, badge, access or a fact by working on a person, a mail or a screen, rather than being handed it. The one full social-engineering build is `lab_social_engineering`, which is browser-only with no VM (`planning_notes/phishing_and_social_engineering/README.md:6` to :13). Its systems are data-driven, so the same blocks could sit in another scenario, but no third scenario has been built from them and the docs do not cover them for authors (`MECHANICS_AUDIT.md`, "Reuse beyond the lab", around line 50). Campaign missions m01 to m09 do not use the `social` block. m10 uses only the physical gate (`scenarios/m10_full_disclosure/scenario.json.erb`, `"gate"`). The `ca*` course missions and `eh_lodge` carry most of the social content on main (grep counts, a lower bound).

The lab's `social` block starts at `scenarios/lab_social_engineering/scenario.json.erb:377`. Its sub-blocks are `characters` (`:402`), `intelFacts` (`:447`), `templates` (`:581`), `mailClient` (`:626`), `osint` (`:708`), `intelBoard` (`:780`), `phishTargets` (`:834`), `pretextNpcs` (`:995`), `triageSets` (`:1057`), `landingPages` (`:1246`) and `engagement` (`:1307`).

Maturity below is from `MECHANICS_AUDIT.md` section 1 (M1 to M12, summary table near line 36). The audit is dated 2026-10-22, so later builds may have moved things on.

#### 2.1 Pretext calls (talking a person into a fact)

- **Player verb:** phone or walk up to a person and talk them into a fact, a reset or a favour, using facts the player has already gathered. The judge scores the pretext against the held facts.
- **Puzzle and story uses:** the best fit in this section for "bluffing". A character gives the key or the reset only after a convincing pretext, not because the player asked. Reporting a bad call costs a channel for a while (see 2.8).
- **Demo and missions:** `lab_social_engineering` (`pretextNpcs` `:995`; `ruth_phone` `:1635`; `desk_phone` `:1857`). `ca03_helpdesk_reset`, `ca12_visitor_tailgater` also declare `pretextNpcs`.
- **Maturity and caveats:** M8, mostly built. Judge tested 14/14 (`pretext-judge.js`), refusals and lockouts done. Browser proof is thin: the pip, the person and mail lockouts, the lockout lift and the portrait tint were checked in Node or the bridge, not on a live path. Open question OQ4 (does a report recover without a lockout). Ruth's phone preview shows her oldest line (R5 F4).
- **Authoring:** `social.pretextNpcs[]` (`:995`); a `phone` object with `callId` (the `callId` pointer on `phone` objects is the only schema check). Validator `validate_social/pretext.rb`, `--strict-social`. Design file `designs/06_pretext_dialogue_system.md` (not read).

#### 2.2 Influence (trust bar on a character)

- **Player verb:** gain or lose standing with a character through how the player talks and acts, shown as a bar.
- **Puzzle and story uses:** lets a pretext or a bluff succeed or fail on the character's standing, rather than on a single flag. Gates what a character will say or reveal.
- **Demo and missions:** `lab_social_engineering` (`characters` `:402`; `pierce_influence` `:408`, `lord_influence` `:420`, `dev_influence` `:430`, each min/max/start).
- **Maturity and caveats:** M2 done. `display.bar: false` in a chat and `mirrorToBehavior` are unit-tested only (`MECHANICS_AUDIT.md` M2 row).
- **Authoring:** `social.characters.<id>.influence` with `global`, `min`, `max`, `start`; `influence.display`.

#### 2.3 Phishing mail (write, send, read the headers)

- **Player verb:** write a spoofed or lure email from a template or from scratch, send it to a target, and then read a `Received` or SPF header as the defender.
- **Puzzle and story uses:** a mail a target acts on is the way in. The engagement report then scores what was acted on (`spoofed_colleague`, `:1432`).
- **Demo and missions:** `lab_social_engineering` (`mailClient` `:626`, `templates` `:581`, `phishTargets` `:834`, mail workstation `:1813`). `ca01`, `ca02`, `ca04`, `ca05`, `ca06`, `ca07`, `ca10`, `ca13`, `ca14`, `eh_lodge` also declare `mailClient`. No campaign mission m01 to m10 does.
- **Maturity and caveats:** M3 mostly done. Mail-channel lockout refusal untested; N15 and N18 partial; scheduler and runner present. `templates` body mode at `:680`.
- **Pillar, not a feature note:** the game models the reasoning and produces no working phishing kit (`README.md:333` to :351, "Model, don't weaponise"). A design that would work as a real kit is a blocker.

#### 2.4 OSINT browser and intel board

- **Player verb:** search sites (company, social, deck) to collect facts about a target, then pin facts on an intel board in one of four modes.
- **Puzzle and story uses:** the source of the facts a pretext or password needs. A fact that a friendly NPC could just tell the player is a candidate for this instead (the player digs it out).
- **Demo and missions:** `lab_social_engineering` (`osint` `:708`, Friendface site `:740`, `intelFacts` `:447`, `intelBoard` `:780`, `osint_workstation` `:1749`, `recon_board` `:1699`). `osint` appears in 12 `ca*` missions, `eh_lodge` and the lab.
- **Maturity and caveats:** M5 done, lab data notes only. M6 done in four modes; defender `indicators` step partial. Readiness is shown before a needed call fact (logged, L4). Intel board has no schema.
- **Authoring:** `social.osint` (`:708`), `social.intelFacts`, `social.intelBoard`; `grant_fact` in `lockedHint` (mentioned in `MECHANICS_AUDIT.md`, M11).

#### 2.5 Inbox triage (sort a seized inbox)

- **Player verb:** give each message a verdict (Trust, Report, Delete, plus Verify in awareness sets) and flag the red flags behind it, then read a score and band.
- **Puzzle and story uses:** a defender task that writes a result global. An NPC or door can key on `triage_pass` (for example `global_variable_changed:triage_pass`, `"value === true"`, `onceOnly`). Closing the overlay early is an abort and writes nothing (`docs/INBOX_TRIAGE_USAGE.md`, "Behaviour to know about").
- **Demo and missions:** `lab_social_engineering` (`triageSets` `:1057`, `triage_workstation` `:1908`). `triageSets` also appear in 13 `ca*` course missions. No campaign mission uses it.
- **Maturity and caveats:** M7, email kind done; text, voicemail, QR and call kinds are deferred to Phase 7. Verify verdict is built but unused. `triage_percent` can be overwritten. The awareness profile never counts Report as wrong, so use `"scoringProfile": "analyst"` for a SAFETYNET round.
- **Authoring:** `social.triageSets[]` with `id`, `messages[]`, `outcome` (`setGlobalPrefix`, `passPercent`), `scoringProfile`; a `triage-workstation` object with `minigameData.triageSetId`; four result globals (`<prefix>percent`, `<prefix>reportRate`, `<prefix>pass`, `<prefix>done`). Full example in `docs/INBOX_TRIAGE_USAGE.md` (Usage in Scenarios).

#### 2.6 Landing-page builder and victim view

- **Player verb:** build a fake sign-in or payroll page from a template, then see who submits to it.
- **Puzzle and story uses:** the awareness mirror is a victim view and a URL and certificate check. A mission could use it for a credential-capture beat, but this is the most sensitive feature here (see the pillar in 2.3).
- **Demo and missions:** `lab_social_engineering` (`landingPages` `:1246`, a payroll link at `:673`). `ca05_signin_pages`, `ca10_downloads_and_fake_checks` also declare `landingPages`.
- **Maturity and caveats:** M9 all built; schema covers `social.landingPages` and `social.osint`. Its guard is duplicated by rule (`MECHANICS_AUDIT.md` M9 row).
- **Authoring:** `social.landingPages[]`; a mail link object with `landingPageId` (`:673`).

#### 2.7 Engagement report and the sort/scope step

- **Player verb:** scope a phishing engagement (work mail or personal mail targets), decide what to stop, and report findings. Picks are scored by correct flags.
- **Puzzle and story uses:** an end-of-mission choice that teaches a judgement (such as "stop and call the emergency contact", `:1343`). Not a lock.
- **Demo and missions:** `lab_social_engineering` (`engagement` `:1307`; `soc_board` `:1920`, `captures_terminal` `:1845`).
- **Maturity and caveats:** M10 built; row order after reload is an open residual.
- **Authoring:** `social.engagement` (`:1307`); `lab.rb`, `board.rb` in the Rails side (`MECHANICS_AUDIT.md` M10).

#### 2.8 Lockouts and forced reports (a cost)

- **Player verb:** a reported pretext locks the person, phone or mail channel for a time, so the player must wait, use another channel or find a different route.
- **Puzzle and story uses:** the cost of a bad choice, which suits "choose with a cost". The lockout lift is a timed event (one minute in the slice, `MECHANICS_AUDIT.md` M8).
- **Demo and missions:** `lab_social_engineering` (`pretext_<callId>_state`; `<character>_forced` latch).
- **Maturity and caveats:** M8 S10, checked in Node and the slice bridge only. A lockout is refused on the person, phone and mail channels before anything opens. Physical `offWhen` on a PC is a different and stricter rule (see the Fit rules in Section 1).

#### 2.9 Physical gates and tailgating

- **Player verb:** follow a guard through a door that shuts again, at a moment when the player will not be seen.
- **Puzzle and story uses:** an opposition moment without a lock. The access doc has the full gate fields and the rule that the door must have no `access` list.
- **Demo and missions:** `test_gate_tailgate`; `lab_physical_pentest` (Len's gate, `playerMayPassIf: courier_ready`); `ca12_visitor_tailgater`; `eh_lodge`; m10 (`"gate"`, four matches).
- **Maturity and caveats:** shipped. North and south doors only. Server-enforced only when `playerMayPassIf` is server-owned or an `rfid_cloner` is in the scenario (`docs/ACCESS_AND_NETWORKS.md`, A12, ANDOC:444). Pointer only: the access doc was covered in another section of the feature digest.
- **Authoring:** `rooms.<room>.doors[].gate` (`openFor`, `openRadius`, `holdMs`, `playerMayPassIf`, `noHold`, `creditOnPass`); NPC `closeDoor` mapping.

#### 2.10 Disguises, wearables, social media feeds and phone pretexts

- **Disguises (hi-vis, costume):** covered by the access doc, A13 (`docs/ACCESS_AND_NETWORKS.md:511`). Not read in this pass.
- **Social media feeds:** an NPC `feed` (`site`, `person`, `posts[]` with `fact`) shows a fact the player can use, for example a pet's name in a password. Shipped only in `test_access_social` (ANDOC:411). The lab's `osint` Friendface site (`:740`) is the lab's own version.
- **Phone pretexts:** see 2.1 (`callId` on `phone` objects). `ruth_phone` at `:1635`.

### Quick picker (Sections 1 and 2)

| Feature | Player verb | Fits when | Authoring cost | Demo scenario |
|---|---|---|---|---|
| Office presets (1.1) | queue, use a machine, switch a socket off | the building needs a working kitchen or copier | low | `office_life_showcase` |
| Needs and routines (1.2) | watch, interrupt, follow | staff should look busy and move around | med | `test_needs_sims` |
| Chatter pools (1.3) | overhear | a pair talks near a room the player passes | low | `office_life_showcase` |
| Exchanges (1.4) | overhear once | one story detail should come up in passing | low | `test_needs_sims` |
| Player levers (1.5) | drop an item, ring a phone, switch a socket | the player should cause a beat on purpose | med | `test_needs_sims` |
| Security windows (1.6) | use a PC left open | optional content only, a free look with a reason | med | `office_life_showcase` |
| Beat gate (1.7) | none (protects a beat) | a story person must be at post for a beat | high | none (m02 plan) |
| Poses (1.8) | see a person sipping or typing | art is approved | med (art cost) | `office_life_showcase` |
| Door hearing (1.9) | listen at a door | the player should know who is inside | low | `test_needs_sims` |
| Pretext calls (2.1) | talk someone into a fact | an NPC should give a key only for a convincing story | high | `lab_social_engineering` |
| Influence bar (2.2) | build or spend standing | a character's cooperation should vary | med | `lab_social_engineering` |
| Phishing mail (2.3) | write and send a lure | a target acts on a mail (not a campaign mission) | high | `lab_social_engineering` |
| OSINT and intel board (2.4) | search and pin facts | the player should collect the facts before a pretext | high | `lab_social_engineering` |
| Inbox triage (2.5) | sort and flag messages | a defender round writes a result global | med | `lab_social_engineering` |
| Landing page (2.6) | build a fake page | a capture beat (see sensitivity note) | high | `lab_social_engineering` |
| Engagement report (2.7) | scope and report | an end-of-mission judgement | med | `lab_social_engineering` |
| Lockouts (2.8) | wait out a refused channel | a bad call should cost time | med | `lab_social_engineering` |
| Physical gate (2.9) | follow a guard through a door | an opposition moment without a lock | low | `test_gate_tailgate` |
| Social feeds (2.10) | read a profile | a fact sits in a post | low | `test_access_social` |

Authoring cost is my judgement from the number of fields and the work the engine needs, not a measured figure.

### Unread or partly read sources

- `planning_notes/phishing_and_social_engineering/designs/*.md` (the detailed design docs 00 to 11), `MECHANICS_AUDIT.md` detail sections M1 to M12 (only the summary and M8 were read) and "Findings in brief" (line 309).
- `planning_notes/phishing_and_social_engineering/README.md` "Key decisions" (line 53 to 278) and "Open questions" (line 284).
- `scenarios/lab_social_engineering/ink/*.ink` and `PLAN.md` (dialogue not read; only the JSON blocks skimmed).
- `docs/ACCESS_AND_NETWORKS.md` A11 to A13 (feeds, gates, disguises) were used by pointer only, not re-read here.
- Section 1: `.claude/skills/mission-office-life/references/*.md` (four files, 56 to 169 lines each) not read; `docs/achitechture/OFFICE_LIFE_MISSIONS_PLAN.md`, `docs/achitechture/NPC_NEEDS_SYSTEM.md`, and `scenarios/m03_ghost_in_the_machine/office_life/` not read; `scenarios/test_needs_sims/PROOF_HISTORY.md` and the staff-room section (`README.md:143` to :206) only skimmed.
- Nothing under `scenarios/*/secgen/` or any SecGen XML was opened.

## Known gaps in the access doc itself (ANDOC:2485 to 2504)

- Server checks for plain `openFor` gates without a split: client-side only (`docs/IDEAS_BACKLOG.md:247`).
- Server enforcement of `wearable.unseenOnly` and `seenBy`: client-side only (`docs/IDEAS_BACKLOG.md:221`, `:230`).
- Validator warning for a `closeDoor` naming a non-gate: schema promises one, none exists (`scripts/scenario-schema.json:4989`).
- Declared grants have no trigger check (`docs/IDEAS_BACKLOG.md:190`).
- Per-lockout scope and machine accounts (keyring phase 3): not built.
- `holdsDoors` approach-drop: not built; no shipped scenario sets `holdsDoors` (ANDOC:2490 area).

## Quick picker: access and networks

| feature | player verb | fits when | cost to author | demo scenario |
|---|---|---|---|---|
| A2 access list | opens a door with the right card | rfid doors that need a role | low | test_access_doors |
| A3 card copy | copies a badge | a card is left or carried | low | test_access_doors |
| A4 sign-in PC | types a password or reads a note | a PC holds the lesson | med | test_access_signin |
| A6 claim | claims an open screen | owner leaves unlocked | low | test_access_sessions |
| A7 policy | faces a lockout | attempts are a risk | low | test_access_signin |
| A8 screen habit | waits for staff to leave | owners have habits | low | demo_access_tour |
| A10 work workaround | exploits a worker's workaround | a shared drive or printer is down | high | test_access_work |
| A12 gated door | follows a guard through | a guard walks a route | med | lab_physical_pentest |
| A13 wearable | puts on a disguise | a disguise changes a check | low | test_wearable |
| A15 keyring | connects with an earned route | a file or invite is the reward | med | test_access_keyring |
| A16 capture proof | plants a device to unlock a secret | a device plant is the lesson | med | lab_physical_pentest |
| A17 kit item | clips a kit item into an object | a tool is needed | low | lab_physical_pentest |
| A18 admin session | escalates to admin | a PC has an admin path | high | test_ops_privilege |
| A21 cracker | cracks a hash with earned facts | intel gathered first | high | test_ops_crack |
| A22 MFA | taps a number or types a code | a phone or device can be held | high | test_ops_mfa |
| A23 helpdesk | requests a reset | recovery is in scope | high | test_ops_helpdesk |
| A25 lock second step | approves a push or types a code | a door or box needs a second factor | high | test_ops_lock_step |
| N1 jack | plugs a drop box in | a wall port exists | med | test_access_networks |
| N2 remote sign-in | signs in to a host from the view | a footholds can reach hosts | med | test_access_networks |
| N6 pivot | reaches a second network | two networks are linked | med | test_access_networks |
| N7 outage | waits for an outage to clear | a network must be down for a while | low | test_access_networks |
| N8 Wi-Fi | joins a keyed AP | a guest or staff Wi-Fi exists | med | test_access_networks |
| N9 port security | finds a refusing port | a port should refuse | low | test_access_networks |
| N10 implant | plugs an injector in | a session is held at a PC | med | test_access_networks |
| N11 patch panel | plants at a numbered port | a panel is in the room | low | test_access_devices |
| N13 discovery | sweeps and scans | hidden devices exist | med | test_ops_scan |
| N14 findings | checks and confirms | decoys matter | high | test_ops_findings |
| N15 technique | uses a card on a finding | a route in is earned | high | test_ops_access |
| N16 terminal skin | types commands | a network is a key part | high | test_ops_skin |

Cost is my own rough judgement from the number of linked fields and validator rules, not from a measured figure.

## Not checked

- Demo scenarios named in ANDOC are the doc's own claims. Not re-verified by opening each scenario.
- Client behaviour described in ANDOC was read from the doc, not from the JS files.
