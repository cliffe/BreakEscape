# ca16 Insider risk: new art list

Nothing below is generated until the owner says yes to that line. One at a time, with feedback between. Gemini concepts go through agy (free); PixelLab steps need the yes.

## New (each needs its own yes)
1. ross_garside: Ross Garside, senior account manager on his last week, 50s, white, north-east England, shirt and loosened tie, reading glasses on a cord. Gemini concept via agy, then pixellab-character-pipeline: walk atlas (create_character, stock six animations in 8 directions plus seated frames), headshot, four talk inits for the owner to pick, talk sheet and visemes --from-talk. Both Ross records carry an identical voice block. One key serves three uses: the training-room intro record, the open-plan record (goodbye) and the learner's costume for the desk step-away (`disguises.ross`). Seated frames are required, because the costume cannot sit without them (seating.js:345). Why new: a speaking named story character; named people keep their own key, and no existing atlas is this man (male_office_worker_v2 is a generic 40s look with no talk or visemes, and a player-choosable avatar).
2. craig_pickering: Craig Pickering, account handler, 30s, white, Bristol (as BRAND_SET.md:360 fixes him; owner question 7 may change this before the concept), open-necked shirt and lanyard. Same pipeline as 1. Why new: a speaking story character (W1 bark, the cooler exchange, the rumour choice); the only free generic (male_nerd_v2) is a 20s red T-shirt look already used for kevin_park's concept.
3. samira_nawaz: Samira Nawaz, account handler, 40s, British Pakistani, cardigan; a headscarf is the owner's call at the concept pick. Same pipeline as 1. Why new: a speaking story character (phone bark, one kind exchange); the built British Pakistani and British Bangladeshi atlases (hamza_iqbal, farah_qureshi, fatima_begum, zainab_hussain) are other named people at other firms.
4. aw_quayholt_open_plan_blended.png: 400x400 person-chat background for the open plan. room-pov-background skill: Gemini concept via agy, then PixelLab conversion at 400x400. Done last, after dressing and lighting. Why new: no Quayholt open-plan room exists yet; m05_open_office_area_blended and the lab open-plan backgrounds show other firms' rooms.

## New, no PixelLab (scripted from existing tiles and props, no yes needed)
5. room_quayholt_open_plan.json and tiles/rooms/room_quayholt_open_plan_20.png: scripts/room_gen/build_aw_rooms.py, new `quayholt_open_plan` target on the room_lw_accounts layout (the ca15 recipe), Quayholt shell and signs.

## Held (owner question, not on this list until a yes)
- Custom poses (phone, drink, use) for ross_garside, craig_pickering and samira_nawaz. Without a yes, Samira takes her call standing with the stock idle, Craig stands at the cooler with the stock idle, and Ross carries nothing visible when he lifts the box (the sealed box simply goes from the desk).

## Reused (no generation)
- Cast: anjali_rao, darren_price, niamh_doherty (ca16 keys), sofia_marchetti (Quayholt HR adviser, full atlas with talk, visemes and pose_drink). Player: the learner's chosen avatar.
- Ross's desk items: office-misc-cup2 (mug), picture3 (photo; picture13 if it reads better in the render), usb_storage_swivel (USB stick of account notes), id_badge (his pass), notes1 (handover notes).
- Receptacles: m09_box_open1 (Ross's box), m09_box_taped1 (the sealed box, shown when the desk is done), m09_folder1 (the handover folder), drop_box1 (IT and security returns), hq_confidential_bin1 (confidential waste).
- Printer beat: the open plan's own copier from the room_lw_accounts layout; notes1 as the sprite of the spare client list (its own type, `ca16_client_list`).
- The five desk items each get their own `type` (equal to the id) with the art key in `sprite`, so the art above is reused unchanged.
- Open-plan dressing: water_cooler1, binder_shelves1, filing_cabinet_steel1, notice_board1, window_blinds1, plant-large set, aw_logo_quayholt1, a closed door prop with exit_sign1 for the stairwell, aw_chair slate/charcoal set, zds_desk1, pc1.
- Branch placeholders until each yes (never shipped): male_office_worker_v2 and male_office_worker_talk.png (both Ross records and the costume), male_nerd_v2 (Craig), a generic female atlas other than the tester's avatar (Samira).
