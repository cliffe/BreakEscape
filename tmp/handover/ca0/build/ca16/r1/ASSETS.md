# ca16 design r1: art list (owner yes needed per PixelLab line)

Nothing below is generated until the owner says yes to that line. One at a time, feedback between.

## NEW (PixelLab, needs a yes)
1. ross_garside: Ross Garside, senior account manager (leaver), 50s, white, north-east England, shirt and loosened tie, reading glasses on a cord. Gemini concept via agy (free), then pixellab-character-pipeline: create_character walk atlas, stock six animations in 8 directions + seated frames; bust/headshot; four talk inits for the owner to pick, then talk + visemes --from-talk. Why new: speaking story NPC; no named key fits (E16_insider_risk.md:84-112 look); generic male_office_worker_v2 is 40s and has no talk/visemes, and named people keep their own key.
2. craig_pickering: Craig Pickering, account handler, 30s, white, Bristol, open-necked shirt, lanyard. Same pipeline as 1 (walk atlas stock six + seated, headshot, talk inits, talk + visemes). Why new: speaking NPC (rumour exchange); male_nerd_v2 is a 20s red-T-shirt look and its concept is already reused by kevin_park.
3. samira_nawaz: Samira Nawaz, account handler, 40s, British Pakistani, cardigan, headscarf optional (owner's call). Same pipeline as 1 (walk atlas stock six + seated, headshot, talk inits, talk + visemes). Why new: no free key fits (named British Pakistani keys hamza_iqbal, robert_vance, farah_qureshi belong to other people); she has 3 voiced lines.
4. pose_phone frames for samira_nawaz (the catalogue's `poses.phone` as other named keys have it). Only if the owner counts it as a stock pose; if it is a custom animation it stays on hold and she stands by the stairwell door with a chatter line instead.
5. Open-plan POV chat background: room-pov-background skill, Gemini concept via agy, then PixelLab conversion to 400x400 (`aw_quayholt_open_plan_blended.png`). Last, after dressing and lighting. Why new: ca15's open plan has none; m05_open_office_area_blended.png and the lab open-plan backgrounds show other firms' rooms.

## NEW, no PixelLab (scripted from existing tiles and props)
6. room_quayholt_open_plan.json + tiles/rooms/room_quayholt_open_plan_20.png: built by scripts/room_gen/build_aw_rooms.py (new `quayholt_open_plan` target), the ca15 recipe: room_lw_accounts layout (desks, PCs, copier, two confidential-waste bins kept) with room_aw_quayholt's shell widened to 20 tiles and Quayholt signs.

## Reused (no generation)
- Cast: anjali_rao, niamh_doherty, darren_price (existing ca16 keys, unchanged). Player female_office_worker_v2.
- Build placeholders until 1 to 3 land: male_office_worker_v2 (Ross), male_nerd_v2 (Craig), female_office_worker_v2 is the player so Samira uses a scenario-local placeholder from the generic set only on the branch, never shipped.
- Ross's desk items: usb_storage_swivel (USB stick of account notes), id_badge (his pass), notes1 (handover sheet), office-misc-cup1 (his mug, verify the file name), hce_whitepaper_frame1 stands in for a photo frame (verify it reads as a photo; else see open question).
- Receptacles: office-misc-box1 (Ross's box to take home), pnw_desk_return1 (handover tray, verify the look), drop_box1 (IT returns, as ca15's lost property).
- Printer beat: photocopier1 (scenario producer object over the map's copier), notes1 printout slot, hq_confidential_bin1 (confidential waste) or the map's own bins.
- Open plan dressing: water_cooler1, coffee_station1, binder_shelves1, filing_cabinet_steel1, notice_board1, window_blinds1, plant-large*, aw_logo_quayholt1, lw_fire_door_propped1 + exit_sign1 (the stairwell door Samira uses), aw_chair_* slate/charcoal set, zds_desk1, pc1.
