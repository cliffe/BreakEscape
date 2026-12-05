# L8 art needs: what in the lodge is still a stand-in

Written 3 Dec 2026 for stage L8 (EH_LODGE_PLAN.md section 20, row "L8 Art"). Sources: the current
`scenarios/eh_lodge/scenario.json.erb` (rendered and listed room by room), `art_prompts/` (cd3dbadf1),
`OWNER_ANSWERS_2026-12-03.md` (`lodge_o3_art: yes`: A1 Dreamer, A4 cast, A5 handler, A3 only if no existing robed
sprite fits; `vega_sprite: yes` is for `chat_minigame_demo`, not the lodge), and the finale screenshot
`/data/tmp/scratch/ded-l7p5b/st03.png`. The scenario is not edited here.

## What the finale screenshot shows (st03.png)

- The robed figures are the `hood_down` hacker sheets: a dark-brown jacket figure and an orange-clad figure with
  hair showing, no robe, no hood, no sea colours. They read as office staff in a fight, not a circle. The
  doormen use the same two sheets, so doormen and figures cannot be told apart.
- The Dreamer (`male_spy_v2`, alpha 0.5, green glow, flicker) reads as a man in a brown trilby and trench coat
  with a halo. Human-sized, no tentacles, nothing of the sea. Its dialogue portrait is the player's own hooded
  hacker talk sheet (`male_hacker_hood_v2_talk.png`).
- The tide gate is the engine's red `emergency-button`; the font is a university fountain (`uni_fountain1`); the
  robe hooks are m10's coat hooks. The room is an office-grade tileset with purple carpet and the existing
  candle objects: fine as a base, not a lodge.

## Facts that shape the priorities

- **The whole cast is shared art.** Every suspect and witness is a stock `*_v2` sheet used by many other
  missions: Gwen `female_office_worker_v2` (99 other scenarios), Oduya `female_blowse_v2` (43), Kwame
  `male_office_worker_v2` (36), Menon `male_nerd_v2` (22), Wrona `male_security_guard_v2` (12), Quayle
  `female_scientist_v2` (12), Hargreaves `female_telecom_v2` (5), Siobhan `female_nurse1_v2` (1, m02). Most have
  a shared `_headshot.png` and no `_talk.png`, so the board's cards and the talk view show a generic face. None looks
  like its row in plan sections 2.1 and 2.3 (silver bob and tweed, headwrap, grey beard and pipe, and so on).
- **The `hood_down` sheets are also m02, m03, m05, m07 and `chat_minigame_demo` hackers**, so players of those
  missions will recognise them as ENTROPY agents, not cultists.
- **No room has a `chatBackground`** (grep count 0): A9 is not started.
- **The handler has no portrait**: a phone NPC with no avatar key, so the phone thread uses the default.
- **Era.** The plan is a modern Members' Night (QR raffle cards, lanyards, headsets, a band T-shirt) held in an
  old 1920s-built harbour lodge. So: cast in ordinary modern dress; the lodge's own things (robes, vestry,
  gate, font, codex, brass, oak) 1920s-period with the sea motif (tide-knots, waves, squid, brass, verdigris,
  sea-green wool). The new prompts follow that split.
- Prompt style: existing portrait prompts are "Make portrait for X" plus the shared dialog-view footer; the
  Dreamer ones are full-body creature concept art. The new people prompts reuse the portrait footer
  and the new object prompts reuse the creature footer reworded for objects. Each new one is a single version
  (a); ask for b and c only if the owner wants alternatives for that item.

## Ranked list

Priority is for the player's experience: 1 is seen constantly or is the climax; 5 is barely noticed.

| Rank | Item (where) | Current asset | Should look like | Pri | Prompt |
|---|---|---|---|---|---|
| 1 | **The Dreamer**, four tiers (`ded_l_manifest_dim/waking/risen/stands`, undercroft; plan A1) | `male_spy_v2` sheet, alpha, glow and flicker via `spriteStyle`; talk portrait is `male_hacker_hood_v2_talk.png` | One huge drowned sea-god: dark teal tentacled mass or hunched titan, barnacled, many closed lids and one half-open eye, violet or sea-green glow. Needs idle, move, wind-up (the ring's tell), attack, hit, defeat. Tiers stay tint, scale and alpha of one creature. Also a talk portrait that is not the player | 1 | Yes: `eh_lodge_dreamer_a/b/c_prompt.txt`. The talk portrait has none: use the chosen concept |
| 2 | **Robed figures and doormen** (6 NPCs: doormen 1 and 2, figures 1 and 2, backfire a and b; plan A3) | `male_/female_hacker_hood_down_v2` (stock hackers in ordinary clothes) | Cult robes in the lodge's sea-green wool with rope belt and brass tide-knot, hood up, one stock walk-and-punch character; the two doormen distinct from the figures (black robe, bone sash and pale half-mask, as prompt b), the backfire figures navy cloaks (prompt c). Standard six animations in eight directions. A3's condition ("unless an existing robed sprite fits") fails: nothing existing is robed | 1 | Yes: `eh_lodge_cultist_a/b/c_prompt.txt` (portraits; the walk sprite follows from the chosen one) |
| 3 | **The five suspects** (Quayle, Menon, Oduya, Wrona, Hargreaves; plan A4) | Stock sheets above, shared headshots, no talk sheet | The look in plan 2.1: Quayle 68 silver bob and tweed; Menon 34 blazer, band T-shirt, lanyard; Oduya 47 headwrap, chain glasses; Wrona 56 grey beard, cable-knit, tattoos, pipe; Hargreaves 24 round glasses, cardigan, tote. Walk sprite (six animations, eight directions), talk portrait and a `<key>_headshot.png` each. These are the people the whole case is about, and the board cards show them | 1 | **New**: `eh_lodge_quayle_a`, `menon_a`, `oduya_a`, `wrona_a`, `hargreaves_a` |
| 4 | **The handler** (phone thread, foyer; plan A5) | None (default phone avatar) | White or Black British man in his fifties, deadpan, never impressed (voice is deep, slow, dry, d12); portrait and headshot | 2 | Yes: `eh_lodge_handler_a/b/c_prompt.txt` |
| 5 | **The three witnesses** (Gwen, Kwame, Siobhan; plan A4) | `female_office_worker_v2`, `male_office_worker_v2`, `female_nurse1_v2` | Gwen 63 Welsh, lilac cardigan, keys on a ribbon; Kwame 41 waistcoat and bar cloth; Siobhan 36 Irish, headset, RFID clip. Same deliverables as the suspects. Lower than the suspects because they are not on the board's suspect cards, but Gwen is the first person met and the stock sheet has 99 other homes | 2 | **New**: `eh_lodge_gwen_a`, `kwame_a`, `siobhan_a` |
| 6 | **Tide gate** (undercroft; the mission's last act; plan A6) | `emergency-button` (the red ESD button) | A large brass sluice wheel on an iron stand in a stone floor, red-painted rim, verdigris, chain; idle, turning (a quarter-turn frame) and water welling at the base. The player turns it to end the night, so it should read as the thing to turn | 2 | **New**: `eh_lodge_tide_gate_object` |
| 7 | **Dread wave ring** (areaAttack tell and impact; plan A2) | A code-drawn red ring (visible in st03.png) | Expanding sea-green or violet ring with a telegraph frame and an impact frame; spec for the VFX workbench, not an image prompt | 3 | None needed (the free VFX workbench, per plan 20); the look is described here |
| 8 | **The font** (undercroft, centre of the circle) | `uni_fountain1` (a university fountain) | Round weathered stone basin on a pillar, carved waves and tide-knots, dark water faintly glowing sea-green | 3 | **New**: `eh_lodge_font_object` |
| 9 | **Robe hooks** (undercroft; the player's "worn smooth" clue) | `m10_coat_hooks1` | Oak rail with brass fish-hook pegs, sea-green robes hanging on some, name tapes, empty pegs | 3 | **New**: `eh_lodge_robe_hook_row_object` |
| 10 | **Robing chest** (vestry; holds Quayle's robe and sigil) | `safe3` (a steel safe) | Oak chest with iron bands, carved waves, robe edge showing | 3 | **New**: `eh_lodge_robing_chest_object` |
| 11 | **Codex lectern** (vestry) | `lectern1` (the same lectern as the hall) | Brass-footed oak lectern, squid-and-wave carving, huge open old book, green ribbon, oil lamp | 3 | **New**: `eh_lodge_codex_lectern_object` |
| 12 | **Raffle drum** (foyer; the QR cards' destination; plan A7) | `sideboard1` (a sideboard; it is not a drum) | Brass-bound tombola barrel on a stand, crank, hatch, painted wave ring, tickets spilled. A puzzle object the player must recognise | 3 | **New**: `eh_lodge_raffle_drum_object` |
| 13 | **Cloakroom favour items**: umbrella (`bag2`, a generic bag), tobacco tin (`qdc_collection_tin1`, the m-series evidence tin), cane (no sprite: default cable icon), projector cable (default cable), notebook (`notes_notebook1`) | As listed | Umbrella with an octopus handle; battered anchor-enamel pocket tin; silver-knobbed blackthorn cane with a green tassel. The cane and umbrella are the ones the player sees carried. Cable and notebook stand-ins are acceptable | 4 | **New**: `eh_lodge_umbrella_object`, `eh_lodge_tobacco_tin_object`, `eh_lodge_walking_cane_object`. Cable and notebook: none |
| 14 | **Brass tide board** (foyer, mirror of the HUD tide bar) and **pilots' tide clock** (hall) | Both `wall_clock1` | Tall brass-and-oak board with a vertical tide scale and a sliding marker, ship's bell at the top. The clock may stay a clock | 4 | **New**: `eh_lodge_tide_board_object` (clock: none) |
| 15 | **Sherry glasses** and bar snack dish (bar; the "three glasses to dust" clue) | `coffee_cups1` for both | Three stemmed sherry glasses with dregs on a brass tray; the snack dish may stay | 4 | **New**: `eh_lodge_sherry_glasses_object` |
| 16 | **Lodge phone** (foyer; dials the desk line) | Default `phone` sprite (none set) | Black candlestick telephone, period, brass dial | 5 | **New**: `eh_lodge_desk_phone_object` |
| 17 | **Room conversation backgrounds** for foyer, hall, bar, library (plan A9) | None (`chatBackground` count 0) | Eye-level views of each final room; a lodge look: oak panelling, brass, sea prints | 4 | None: the `room-pov-background` skill writes its own concept prompt from the finished layout, and runs after room dressing and lighting |
| 18 | **Terrace Flask and Smokers' bench** (Wrona's secret; terrace is a `room_lw_kitchen` type) | Flask: the plain `notes` sprite; bench: `hospital_chair2` | A hip flask (pewter, dented) and a wrought-iron slatted bench. Terrace room tileset is a kitchen one, which room dressing should weigh | 5 | None (low value; add if the owner wants it) |
| 19 | **Lever items and bags**: three `book1`, `binders1` (tide table), slide clicker (`usb_storage_swivel`), `clipboard_chart1`; bags `bag3/5/7/11`, `briefcase3` | Stock office props | Generic stock is acceptable: they are meant to look like members' belongings. Bags are lockpick targets and read well | 5 | None needed |
| 20 | **Room dressing generally** (the office-grade tileset, `filing_cabinet_steel1` as the AV cupboard, `hospital_chart_board1` as the case board, `photocopier1`, `kettle1`, `undercounter_fridge1`) | Stock office and hospital props | A 1920s oak-and-brass look would lift every room, but this is a tileset and room-dressing job, not a sprite ask | 5 | None; belongs to `mission-room-dressing` |

Not in the lodge's scope (no ask): the player (`female_hacker_hood_v2`, the standard agent), the keyloggers
(`keylogger_flat`), the capture-log tablet, QR raffle cards (`qr_card` is what a QR card is, so A7's card half
is settled as reuse), the doom bar's skin (owner note on doom_q7_art; a separate packet).

## Suggested order for the pipeline run

One image at a time with the owner's feedback, as plan row L8 says: A1 Dreamer (it waits on EP3's data shape for
the wind-up frames), then A3 robes (six NPCs hang on one sprite), then the five suspects and the handler
together (the board needs all headshots at once), then the witnesses, then the tide gate, then the vestry and
undercroft set (font, hooks, chest, lectern), then the raffle drum and cloakroom items, then A9 backgrounds last.

## New prompts added (art_prompts/, 20 files)

People (portrait footer as the cultist prompts): `eh_lodge_quayle_a`, `menon_a`, `oduya_a`, `wrona_a`,
`hargreaves_a`, `gwen_a`, `kwame_a`, `siobhan_a`.
Objects (creature footer reworded): `eh_lodge_tide_gate_object`, `raffle_drum_object`, `font_object`,
`robing_chest_object`, `codex_lectern_object`, `tide_board_object`, `robe_hook_row_object`, `umbrella_object`,
`tobacco_tin_object`, `walking_cane_object`, `sherry_glasses_object`, `lodge_desk_phone_object`
(all `_prompt.txt`).
