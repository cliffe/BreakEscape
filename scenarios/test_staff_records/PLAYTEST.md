# test_staff_records: playtest (about 15 minutes)

Quayside Guest House. The takings are gone; one of three guests took them. Climb from reception to administrator on the front desk PC, copy one guest record, and check it against what the guests say.

**Status of these steps.** This was written from the code and the two contracts before the screens were finished, and nothing has been run. Steps marked **(U)** need work that is not in this branch, or could not be confirmed from the code:
- the Look round button and the Console's look commands (`hack2/climb-client`);
- the Guest records window and the `records` command (`hack2/records-window`);
- the look server routes (`hack2/local-look-server`).
Merge all three before playing past step 6.

## Setup

Keyless server on 3011 to 3013. The scenario has no Mission row until it is seeded, so make the game with `swap-scenario-game.rb`, as in `scenarios/test_ops_privilege/PLAYTEST.md` (Setup), naming `test_staff_records`.

## What is where

| Place | Thing | What it is |
|---|---|---|
| Front office | Your laptop, Wall network socket | plug the laptop in to get onto `guest_house_lan` |
| | Front desk PC (`fd-desk-01`) | reception sign-in; the card mistake (a sudo rule); the guest records |
| | Office PC (`office-desk-01`) | a folder permission mistake; no records |
| | Sign and note by the keyboard | `imoreau` / `Larkspur-Tide-88` (both PCs) |
| | Filing cabinet (not locked) | cards "Local misconfiguration" and "Default account sign-in" |
| | Case file | the final call |
| Guest lounge | Mr Pryce, Ms Haddad, Mr Boateng | the suspects; one note and one bag each |
| | Lounge PC (`guest-lounge-01`) | nothing wrong with it |

Who took the takings is dealt per game. The thief was by the luggage room late on and carries a small brass key.

## Friendly run (Panels view)

1. Start. The brief shows once: the theft, the thief's description, and one answer at the end.
2. Read the note by the keyboard. Take both cards from the filing cabinet. Pick up your laptop.
3. Open the Wall network socket and answer yes to "Plug your laptop into the guest house network?". Open the laptop's network view and scan. Three PCs are listed. No local service appears on any of them.
4. Sign in at the Front desk PC (at the keyboard, or from the laptop) as `imoreau` with the password from the note. The desktop opens as reception, with no Guest records button.
5. With the session open, open the network view. **(U)** The front desk row has a **Look round** button. Press it. A finding appears: "Something here looks out of place. Confirm it to see what."
6. **Wrong card first.** Test the finding, then Run with "Default account sign-in". It is refused and nothing closes.
7. **(U)** Run with "Local misconfiguration". The session becomes Desk administrator.
8. **(U)** On the desktop, open Guest records. Choose a guest, then Where they were or What they carry (no Interests). Confirm "Copy this one record? You can only take one." with **Copy it**. The export line shows, and the casebook gains a firm find marked "You saw it in the front desk records."
9. **(U)** Open Guest records again: "You've copied one record already..." and no second pick.

## Console run

Use a new game. Steps 1 to 4 as above, then switch the network view to **Console**. All of this block is **(U)**: the commands marked with it are the contract's, and the module name and the finding alias are the server's and the client's to choose.

| Type | Should show |
|---|---|
| `sweep` | the guest house network and its machines |
| `nmap fd-desk-01` | KeyDesk 3.2 only; no line for the local mistake |
| `signin fd-desk-01` | the sign-in prompt; use `imoreau` |
| `sudo -l` | the rule `(root) NOPASSWD: /opt/deskbook/bin/dbctl *`, then a game note that something looks out of place |
| `/opt/deskbook/bin/dbctl --help` | `reindex` and `hook <script>` |
| `exit` | back to the console prompt |
| `vulns` | the local finding, unconfirmed |
| `use <number or path of the module for it>` then `check` | the finding confirmed |
| `run` | a session as Desk administrator; `sessions` lists it |
| `records` | the Guest records window; pick as in step 8 |

Then check a clean machine: sign in on `guest-lounge-01` and type `sudo -l`. It prints an ordinary answer with no game note, and `records` is treated as an unknown command.

## Switch views after Test

1. New game. In Panels, sign in as `imoreau`, **(U)** Look round, then Test the finding.
2. Switch to Console. The finding is still confirmed; `use`, then `run`, works without testing again.
3. Switch back to Panels. The row shows the Desk administrator session.

## Reload after the pick

**(U)** Copy a record, then reload the page. The casebook still has the find and its origin. Sign in as administrator again if the session is gone: Guest records opens on "You've copied one record already..."

## Second tab

**(U)** Before picking, open the same game in a second tab, both at the Guest records window. Pick in the first. Then pick a different record in the second: it gets no second record, and shows the "already copied" line. Reload the second tab: its casebook has the one find.

## Sign out and get admin back

1. **(U)** As Desk administrator, choose Sign out on the desktop.
2. Sign in as `imoreau` again. It opens as reception, with no Guest records.
3. In the network view the finding is still there, confirmed. Run it again with the card. The session is Desk administrator, and Guest records shows the pick as used.

Also try `deskadmin` at the sign-in screen: you were never given its password, so you cannot type your way back.

## Chat check

1. Before the pick, ask Mr Pryce: **Ask about...**, then Ms Haddad, then Last night. Note the answer: a guest can be wrong or lie.
2. **(U)** Copy Ms Haddad's Where they were from the records. The casebook shows the record beside what Mr Pryce said; the record is the one to believe.
3. **(U)** Open Ask about again. Ms Haddad's Last night is no longer offered.
4. Doing it the other way round (pick first) offers nothing to ask for that person and topic.

## The other two PCs

- **Office PC.** Sign in as `imoreau`. **(U)** Look round (Console: `icacls C:\Deskbook\Sync`) finds the folder mistake. Test and Run with "Local misconfiguration" gives Office administrator. No Guest records button.
- **Lounge PC.** Sign in as `imoreau`. **(U)** Look round finds nothing, and its lines read like a clean machine's.

## Ending

Open the Case file in the front office, call each guest Thief or Clear, and submit. "Case closed" shows. Mythos is set up for this mission as in `test_mythos`; try it on the front desk finding.
