# The approaches the engine has

Check the README section before using a setting; this list says what exists and what a believable "no" is. Kinds: P people, H physical, W wireless, C computers, O open sources.

| Approach (id) | Kind | What the player does | Settings to look up | What makes it a "no" |
|---|---|---|---|---|
| Talking (`talk`) | P | Asks the person, or asks others about them | deduction cases: topic clues, quests, openers or influence | They don't answer that topic, or not yet |
| Quest (`errand`, the checker's id) | P | Does their main job | `social.deduction.quests` | They want nothing, or do it themselves |
| Phishing email (`phish`) | P | Writes a message that must convince this person | `social.phishTargets`, `social.mailClient` | Nothing personal online to make it convincing; checks the sender; reports it |
| QR card or fake page (`qr`) | P | Gets a login through a card or a copied page | `social.landingPages`, message kind `qr` | Reads the address first; never scans codes |
| Phone pretext (`call`) | P | Rings pretending to be someone | `social.pretextNpcs` | Rings back on the known number |
| Use what you know (`rapport`) | P | Brings up something they found out about the person: honest common ground, or a pretext | `social.intelFacts`, `grant_fact`, a choice in ink that checks the noted fact (`se_intel_*`) | Private, and unsettled that the player knows it; catches the pretext out |
| Social media and web (`osint`) | O | Reads profiles, posts and company pages | `social.osint` | No profile, or a private one |
| Lock picking or keys (`locks`) | H | Picks or finds the key | `lockType: "key"`, `lockpick` | A PIN, card or print lock instead; keeps it on them |
| PIN lock (`pin`) | H | Finds the code, dusts the pad, or uses the cracker | `lockType: "pin"`, `dustable`, `fingerprint_kit`, `pin-cracker` | Wipes the pad; uses a key |
| Fingerprints (`prints`) | H | Lifts a print and opens a print lock | `lockType: "biometric"` | Nothing of theirs takes a print |
| Card copying (`rfid`) | W | Copies a card near its owner | `rfid_cloner`, NPC `cloneable` | Card in a shielded sleeve; a card type that can't be copied; no card |
| Bluetooth (`bluetooth`) | W | Finds a device and opens its lock | `bluetooth_scanner` | Turned off |
| Rogue Wi-Fi (`rogue_wifi`) | W | Hides an access point that copies the real network's name | `rogue_ap`, `hideable`, `wifiTwin` | Uses mobile data; has no phone; notices the sign-in page |
| Keylogger (`keylogger`) | C | Fits it, then gets the person back to their keyboard | `requiresItem`, `captureProof` | Second sign-in step; own laptop never left; checks the cables |
| Written-down password (`written`) | C | Finds it on a note | `habits.writesDown`, `postitNote` | Uses a password manager |
| Password cracking (`crack`) | C | Uses facts learnt about the person | `cachedAccounts`, `crack` | A long random password |
| Hacking (`hack`) | C | Finds a vulnerability and uses a matching attack | `networks`, `weaknesses`, `technique_card` | Patched, or not on a network the player can reach |
| Planted device (`plant`) | C | Drop box, or a USB stick someone plugs in | `rogueDevice`, `networkJack`, `grant_foothold` | Port switched off; hands the stick in |
| Logs and cameras (`logs`) | C | Reads a record of who went where | `logSources`, readers | Wasn't in view; signed in on paper |

## Using what you know in conversation (`rapport`)

The player finds something about a person online or in a public place, notes it, and a new choice appears when they next talk. It is ink and settings only.

- **The choice rests on the noted fact.** Seeing a post isn't enough if it wasn't noted, and there is no choice to guess at before then.
- **Two kinds.** Honest common ground ("I saw your photos of the harbour") or a pretext ("Your editor asked me to check the dates"). Pick the one that suits the person.
- **It pays with something that already exists:** a topic they would otherwise dodge, an item or room they let the player near, or a clue that also has another route. It adds no new kind of clue and no score.
- **The choice never says what it will give.**
- **It works on most people, not all.** Someone private says it's unsettling; someone careful catches the pretext out. They say so plainly, and nothing closes. Who it works on is the same in every game and says nothing about guilt.
- **Use it once each.** When it has been said, the choice goes, and the person doesn't repeat themselves.
- **Rapport that raises influence** is a separate line on a read post, not a noted fact: `references/side-quests.md`, "Influence".
- **One find can be used more than one way:** in talk, in an email, or as a hint to a password. Plan feeds with that in mind, so a fact the player spent time finding is rarely good for one thing only.

## A keylogger's catch is a real capture

File what a keylogger catches as a capture. It then shows in Catches and can be used to sign in. Never hand it over as a loose note or an object that gives one: the log stays empty, and the message "it's in your log" is untrue. Three missions made this mistake before one was played all the way through.

Four settings, copied from a mission where it works (ids changed; the full reference is the keylogger part of `docs/ACCESS_AND_NETWORKS.md`):

```json
"social": { "captures": { "revealSecret": true } }
```

On the person whose sign-in is caught (they have `creds`, so the capture needs no secret of its own):

```json
"captureProof": [
  { "planted": "role_keylogger", "on": "guest_pc_lead" },
  { "planted": "gift_keylogger", "on": "guest_pc_lead" }
],
"eventMappings": [
  { "eventPattern": "global_variable_changed:guest_pc_captured", "condition": "value === true",
    "onceOnly": true, "cooldown": 0,
    "addCapture": { "targetId": "guest_pc_login", "kind": "credential", "address": "the account name",
      "host": "Guest PC", "note": "Typed on the guest PC while your keylogger was on the lead." },
    "actions": [
      { "type": "hint", "title": "Keylogger: login caught", "message": "The sign-in is in your capture log.",
        "openCapture": "guest_pc_login" }
    ] }
]
```

- List every keylogger the mission can give out in `captureProof`. One left out catches nothing, and no error says why.
- Put the new row last in the person's list: saved games know rows by position.
- Give each catch its own `targetId`. A keylogger and a rogue access point catching the same person need two.
- Every way of getting a keylogger must leave the player holding a `capture_log` item too.
- The choice that gets the person to sign in shows only while the keylogger is fitted.

Add a row when the engine gains an approach. If a "no" in the last column has no setting behind it yet, ask the orchestrator before promising it in a plan.
