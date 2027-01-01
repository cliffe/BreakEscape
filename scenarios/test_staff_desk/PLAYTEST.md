# test_staff_desk: playtest (about 10 minutes)

One room, the front office of the Quayside Guest House. Three guests, something missing from the safe, and the door records on the front desk PC.

**Nothing here has been played in a browser.** The server answers (scan, check, Test, sign-in, the refused card, the step-up, who sees which files) were run through the real routes in a temporary test. The Console lines were fed to the game's own parser (`terminal-grammar.js`). Screen wording and layout are read from the code; items marked (unconfirmed) most need a look.

## Setup

```bash
export PATH=/opt/rbenv/bin:/opt/rbenv/shims:$PATH RBENV_VERSION=3.1.6
PLAYTEST_PORT=3011 tools/playtest/start-keyless-server.sh
env -u BUNDLE_PATH BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/swap-scenario-game.rb test_access_signin test_staff_desk   # prints GAME_ID=
```

The scenario has no Mission row until it is seeded, so the second command swaps it into a `test_access_signin` game (as `test_ops_privilege` does).

## Friendly view

1. Read **Sign: Start here**. The Bea contact on your phone has "Where do I start?".
2. Click **Your laptop** to pick it up.
3. Click the **Filing cabinet** (it is open) and take both cards: **Remote exploit** and **Default account sign-in**.
4. Click the **Note under the keyboard**: Ines's sign-in, `imoreau` / `Larkspur-Tide-88`. The **Guest register** gives the rooms and keys.
5. Click the **Wall network socket** and choose **Plug it in**. The network map opens (if not, click the socket again).
6. Click **Find machines**. Two machines appear: `fd-desk-01` (Front desk PC) and `bo-desk-01` (Back office PC).
7. Click `bo-desk-01`, then **Scan**, then **Look for vulnerabilities**. One service, Saltmarsh ShareBox 5.4, and nothing found. Go back to the map.
8. Click `fd-desk-01`, **Scan**, **Look for vulnerabilities**. One finding, f1: "The door key program hasn't had its update installed."
9. Click **Test**. f1 is now confirmed, High: "IT skipped this update, so any user of this PC can become its administrator. Fix: install it, and keep the program updated." It needs a session on `fd-desk-01`.
10. Optional: under f1, pick **Remote exploit** and click **Run** now. It says something this needs is still missing. Nothing changes.
11. Click **Sign in** on `fd-desk-01`. At the sign-in screen use the **Ines Moreau** account and type the password (unconfirmed: tile or name box).
12. Look at Ines's files: only **Shift notes.txt**. The door records are kept under another account. Close the desktop and return to the map.
13. Under f1, pick **Default account sign-in**, **Run**. A short note says this attack is for a different kind of vulnerability. Ines stays signed in and f1 is unchanged.
14. Pick **Remote exploit**, **Run**. It works: the session on `fd-desk-01` is now **Desk administrator**, and the machine shows as Compromised.
15. Click **Open** on `fd-desk-01`. Open **Guest records.txt**.
16. A message from Bea arrives. Close the windows, open your phone, call **Bea Lindqvist** and answer **Mr Pryce, Room 1.** The "Case closed" screen appears.

Also worth one try: **Need a hint?** under f1 before step 14 marks the card that fits. A wrong name at step 16 gives a reason and asks again.

## Console

Start a fresh game (run the swap command again), do steps 1 to 5, then click **Console** in the view's title bar. Type these in order.

| # | Type | Should show |
|---|------|-------------|
| 1 | `sweep` | `fd-desk-01` and `bo-desk-01` |
| 2 | `scan bo-desk-01` | Saltmarsh ShareBox 5.4 on port 445 |
| 3 | `check bo-desk-01 files` | nothing found |
| 4 | `scan fd-desk-01` | Saltmarsh KeyDesk 3.1 on port 8090 |
| 5 | `check fd-desk-01 keydesk` | f1, unconfirmed, the update text |
| 6 | `confirm f1` | High, the fix, needs a session on `fd-desk-01` |
| 7 | `signin fd-desk-01` | "Opening the sign-in screen for ..." then sign in as Ines |
| 8 | `open fd-desk-01` | Ines's desktop: Shift notes.txt only. Close it |
| 9 | `use Default account sign-in on f1` | refused, wrong kind of vulnerability; nothing changes |
| 10 | `use Remote exploit on f1` | a session as Desk administrator |
| 11 | `open fd-desk-01` | the desktop with Guest records.txt |

Then finish as Friendly step 16. The exact wording of each printed reply is (unconfirmed).

### The same with the framework prompt

After line 6 and signing in (7):

```
msfconsole
search keydesk
use exploit/multi/smb/saltmarsh_keydesk_published_flaw
show options
run
```

`search` lists two modules, one for each card held. `run` does what line 10 does. `use auxiliary/scanner/smb/saltmarsh_keydesk_login` then `run` is the wrong card and is refused. In place of lines 5 and 6, `use exploit/multi/smb/saltmarsh_keydesk_published_flaw` then `check` also tests f1. `exit` leaves the framework prompt.

## Switch views after Test

1. Fresh game. Do Friendly steps 1 to 9.
2. Click **Console**. Type `signin fd-desk-01` and sign in as Ines.
3. Type `use Remote exploit on f1`.
4. Click **Panels** (the same button). The map shows `fd-desk-01` as Compromised, f1 as worked and the Desk administrator session (unconfirmed).
5. Click **Open**, read **Guest records.txt**, and finish with Bea.
