# demo_ops_explore: guided playtest ("From the front desk to the plant room")

A demo scenario, about 10 minutes. Harrowfield Cold Store: plug a drop box into the office network, get a session on the front desk PC, step up to administrator, reach the comms room network from that PC, take the jump box there, cross to the plant network through it and sign in to the plant NAS. Every name, address and product is invented. No password appears in this file; read them on screen.

## Setup

As demo_ops_terminal's PLAYTEST.md (keyless server on your own port, `tools/playtest/new-game.rb demo_ops_explore`, no flags). The view opens as the Terminal (`networkView.defaultSkin: "cli"`); every beat also works in Panels without typing.

## Layout

```
 [comms_room]
      |
    north
      |
 [reception]  (start)
```

| Room | What matters | Ids |
|---|---|---|
| `reception` | Noor at the front desk, the front desk PC, the wall port, the filing cabinet against the left wall (two technique cards); the front desk PC sits on the desk | `noor_haddad`, `frontdesk_pc`, `office_jack`, `desk_drawer` |
| `comms_room` | Wendell (holds the jump box key), the jump box (on `comms_net`) and the plant NAS (on `plant_net`); both headless, network only | `wendell_briggs`, `jump_box`, `ops_nas` |

Networks, all found by sweep: `office_lan` (10.40.0.0/24: `frontdesk_pc`), `comms_net` (10.50.0.0/24: `jump_box`) and `plant_net` (10.60.0.0/24: `chiller_ctl`, a device, and `ops_nas`). `networkLinks`: office_lan-comms_net and comms_net-plant_net only, so it is a two-hop pivot: a front desk session reaches the comms network, and only a jump box session reaches the plant. Foothold: `jack_office_jack`. Account-only accounts: `mo_lindqvist` (user), `ledger_admin` (administrator, local to the front desk PC), `ledger_backup` (the NAS).

Findings: `frontdesk_pc.ledgerline.books_gap` (unpatched, a user session as Mo; card "Known update gap"), `frontdesk_pc.reports.runs_as_admin` (setting mistake, needs a user session, an administrator session; card "Left-open settings"), `jump_box.shell.support_login` (setting mistake, a user session as Wendell; the same card). No realism entries are linked, so every finding, the two setting mistakes included, shows one generated fictional id of the form `CVE-<year>-9NNNNN`, seeded from the finding id (cli-gen/defaults.js `idOf`/`findingCli`, realism/advisory.js `shownId`; no class check).

## Beats

0. Noor's greeting ("You're the tester? ...", which points to the cards in the filing cabinet) plays once at the start, before the drop box goes in, and never after it is plugged in (`game_loaded`, condition `plug_in_done !== true`).
1. Take both cards from the filing cabinet. Plug the drop box into the wall port (task `plug_in`). Sweep the office network (`sweep_office`).
2. Scan and check the front desk PC; confirm the Ledgerline Books finding and use the update-gap card: a user session as Mo (`user_session`, Noor remarks once).
3. Step up, either way, each alone:
   - a. Confirm the report runner finding and use the left-open settings card (it needs the user session).
   - b. On Mo's desktop read `ledgerline-setup.txt`, then sign in to the front desk PC as the Ledgerline administrator with that password.
   Either ticks `admin_session`. An administrator sign-in at the front desk keyboard, before any network work, also ticks it early and out of order: intended, as that is a real way up too. The administrator sees Noor's profile (the owner's) and its own, which holds `Nightly backup.txt`: the NAS account and password.
4. With a front desk session held, sweep the comms room network (`sweep_comms`; signing in to the jump box also ticks it, as the saved key connects without a sweep). Get a session on the jump box, either way, each alone: ask Wendell "How do you get onto the plant network?" (he gives the saved key; Connect from the inventory), or confirm `support_login` and use the left-open settings card (`jump_session`). Connect before the comms network is reached says "<host> can't be reached from here. You need a way onto its network." and works once it is (keyring.js:732-733, remote-host-text.js:161; routes from credential_keyring.rb:552-559).
5. Sweep the plant network (`sweep_plant`; signing in to the NAS also ticks it). Sign in to the plant NAS with the backup account (`reach_nas`; Wendell remarks once). Read `chiller-handover.txt`: the end of the main path.
6. Optional (aim marked optional): once on the plant NAS, unplug the drop box (`unplug`; an earlier unplug ticks nothing). Every session through it ends and both networks go. Plug it back in, retake the sessions (the saved key and the cards still work, the passwords are in Notes) and sign in to the NAS again (`retake`).

7. Ending: talk to Wendell after the NAS sign-in and choose "I've been through to the NAS. Can we wrap up?". He warns that this ends the demo and suggests pulling the drop box first; "Not yet." returns to his hub. "Go through it." asks the engine's `#ending_check` about the open optional tasks (unplug, retake), then he says in a few short lines what the player did, what to report about the chiller and how it could have been stopped, completes `debrief` (aim `wrap_up`, `missionConclusion`) and the "Demo complete" success screen appears. Check it also works after the retake.

## Lose the bridge and retake it

Sign out of the jump box alone: the NAS session (over the pivot) ends and the plant network leaves the view; the comms network stays, because the front desk session still holds it. Sign in to the jump box again (saved key or card): the plant network comes back and the NAS takes the same password. Sign out of the front desk PC instead: the comms network and the plant network both go, with the jump box and NAS sessions; sign in to the front desk PC again, then the jump box, then the NAS. In the console, `ip a` should show the second card go and come back with the map once slice A lands (the Stage 4 console check in PLAN_EXPLORE).

## Known gaps

- None on the bridge: with the comms network between them, the jump box is the only way onto the plant network (reach walk: app/models/break_escape/network_access.rb:1343-1366 `reach_spread`, 1485-1500 `reach_session_hosts`). The validator's "Link reach" lines list pivots structurally and read as if the front desk alone reaches plant_net; it does not without a jump box session.
- The generated advisory ids are fictional and also shown on the two setting mistakes; nothing in the engine marks a misconfig as having no advisory.

## What a player should learn

- A session is a foothold on one machine; an ordinary user can do little, an administrator can read everyone's files on that PC.
- There is usually more than one way up: a second flaw that needs a session, or a password left in a file.
- Files on a machine lead to the next machine (the backup job's account opens the NAS).
- Pivots chain: each session opens the next network, and a jump box is often the only door to the one that matters. Losing one session cuts off everything beyond it, and pulling an unknown box off a port cuts off everything it carried.
- Wendell's note: a device that trusts its own network is only safe while that network stays separate.
