# Lab trailer round 2 plan: full cut with a tool roll

Owner answers are in `docs/video/logs/lab_physical_pentest_VIDEO_LOG.md` (round 1). Round 2 is the **full cut** on Cold Bond Circuit, Labs look, with a Fairbairn close-up, a **tool roll** naming every technique the lab covers, a proposed **Labs card skin**, and a new **Labs close**.

## Shape (draft, about 75 to 90 s)

1. Lab name card (Labs skin).
2. Ruth's hook: R3 "Three routes in, and every one leans on people being helpful." (kept).
3. Three or four hero beats, 3 to 4 s each, from takes already recorded: hi-vis tailgate (t15), keylogger and H1 (t20), BadUSB drop and Sofia (t10), dwell clone on Len (t30), lockpick and lights (t02).
4. **Tool roll**: one name card and a short flash of the tool or minigame per technique, two beats each (about 1.4 s at 86 BPM), on the music's grid. The name sits on the flash as a Labs-skin label, or as a 0.5 s card then the flash; the edit stage tries both on two items and picks one.
5. Fairbairn stakes beat: "Forty years I've had this firm" (2.81 s) over a tight crop of his portrait, nothing else of the debrief on screen (no subtitle bar, no room, no score).
6. Chris's H1 "Right, password again." or Ruth's line as the human close (keep both lines as now).
7. Labs close (below).

## Tool roll: every technique the lab covers

Built from the scenario's aims and tasks (`scenarios/lab_physical_pentest/scenario.json.erb`, aims `keylogger` to `bonus_beats`). Card text is two short lines. Values (passwords, PINs, Wi-Fi keys, badge numbers) never on screen: pick flash frames without them, or blur.

| # | Card | Task ids | Flash | Take |
|---|---|---|---|---|
| 1 | Pretext / Reception | opt_reception | talking past reception, visitor book | NEW |
| 2 | Disguise / Tailgating | tailgate_in | vest, through the door behind Len | t15 |
| 3 | Hardware / Keylogger | plant_kl, grab_creds | plant behind Chris's PC | t20 |
| 4 | Captured / Credentials | use_creds | hot-desk sign-in succeeding (no typed password visible) | NEW |
| 5 | Unlocked / Screens | opt_unlocked | Melanie's PC open while she is at coffee | NEW |
| 6 | BadUSB / Drop | drop_usb, usb_foothold | Sofia picks up the stick, Remote Session lands | t10 |
| 7 | USB / Baiting | opt_lure | the plain storage stick someone opens | NEW |
| 8 | QR Code / Lure | opt_qr | Sofia scans the card | t11 |
| 9 | Malicious / Cable | opt_cable | Sofia plugs the cable in | t12 |
| 10 | Rogue / Wi-Fi AP | wireless_harvest, opt_rogue_ap* | plant the AP in reception, blinking twin (no key page) | NEW |
| 11 | Network / Drop Box | opt_netdrop, opt_dropbox_view | plant on the live port, the drop box view | NEW |
| 12 | RFID / Cloning | opt_clone, opt_clone_in_place | dwell bar on Len | t30 |
| 13 | Shoulder / Surfing | opt_pin | watching the records keypad from the ledger shelves (no digits) | NEW |
| 14 | Lock / Picking | store_picked | pick panel, then the lights strike | t02 |
| 15 | Fingerprint / Dusting | opt_safe (kit_dust) | dusting the safe keypad (no worn-key digits readable) | NEW |
| 16 | Clean Desk / Badge | opt_clean_desk | pocketing a badge left on a desk | NEW |
| 17 | Document / Disposal | opt_doc_disposal | sensitive papers left for disposal | NEW |
| 18 | Door Controller / Admin | opt_controller, opt_door_admin | the controller's admin page (no password) | NEW |
| 19 | Propped / Doors | opt_propped, post-room wedge | Kieran's printer jam, the wedged post-room door | NEW |
| 20 | Staff Needs / Levers | snack socket lever | switch the snack socket off, staff walk to the kitchen | NEW |

Rules of engagement and scope (`roe_ack`, `opt_scope`) are not techniques; they may appear as a frame of the RoE board in the premise, not in the roll.

Order in the roll: grouped by kind (people, devices, wireless and network, badges and locks, the building), the edit stage decides the final order on the music.

## Labs card skin (proposal)

A card skin distinct from the house navy-purple glitch: the review page shows the current skin and one or two Labs options side by side on the same card text ("Physical Pen Testing", one tool-roll label). Pixel fonts only, 2 px borders, no radius (pixel-art UI rule).

## Labs close

Hacktivity logo **centred**; the existing **Cyber Security Labs to Games glitch morph** plays; **no red hex curtain** (that belongs to the Licence to Hack theme); "Play now" and hacktivity.co.uk stay. Behind a prop so the Licence to Hack close is byte-identical.

## Round 3 changes (owner answers, 3 Dec)

1. Title card "Physical / Pen Testing": house skin (no `style:labs`).
2. "Twenty / Techniques" card: house skin.
3. Tool roll: per technique a full-screen plate card (one beat, about 0.698 s) then the flash (two beats, 1.4 s) with no lower-third. Twenty items, about 41.9 s. Order and flashes as in round 2.
4. Fairbairn beat removed (t53 not used).
5. Labs close: morph runs Games to Cyber Security Labs (reverse), holds on Labs. New CtaShot prop, Licence to Hack close byte-identical.
6. Crops on the BadUSB flash (16:9) and keylogger flash (9:16) so no hint text shows.
