# Office life sound credits

Sources for the eight office-life sounds in `public/break_escape/assets/sounds/` (plan: `OFFICE_LIFE_PLAN.md` 12.6). Every source is Freesound, licence Creative Commons 0 (checked on each sound's page on 2026-11-06). No attribution is required; this file records provenance anyway.

Freesound's original downloads need a login, so every file was made from the public HQ preview (`cdn.freesound.org/previews/.../...-hq.mp3`, MP3 at about 128 kbps) rather than the original WAV. All processing was ffmpeg or numpy. Loops are OGG Vorbis, one-shots MP3. Loudness is set by EBU R128 integrated loudness (LUFS), peaks held under -1 dBFS.

| Key | File | Freesound title | Author | URL | Licence | What was done |
|---|---|---|---|---|---|---|
| `office_ambient` | `office_ambient.ogg` | Air Conditioning Ambient sound loop | jbeetle | https://freesound.org/people/jbeetle/sounds/274776/ | CC0 | 20.6 s source joined to itself with a 1.5 s crossfade, cut to 24 s, tail crossfaded 1.5 s into the head for a seamless loop, stereo, -26 LUFS. Air handling only: no murmur layer. |
| `kitchen_tone` | `kitchen_tone.ogg` | Humming sound effect \| from fridge | Ironlink15 | https://freesound.org/people/Ironlink15/sounds/353797/ | CC0 | 10.4 s taken from the 11.6 s source, 1 s tail-into-head crossfade for a seamless loop, stereo, raised about 18 dB to -28 LUFS (the source is very quiet). |
| `typing_loop` | `typing_loop.ogg` | Computer keyboard typing snippet mono [loop] | cabled_mess | https://freesound.org/people/cabled_mess/sounds/361639/ | CC0 | 5.0 s window (23.8 s on) chosen so both ends fall in gaps between keys, 0.15 s tail-into-head crossfade, mono, -30 LUFS. |
| `copier_run` | `copier_run.mp3` | photocopy.wav | Eirikr | https://freesound.org/people/Eirikr/sounds/185886/ | CC0 | 4.0 s cut (1.9 s on) from the 8.4 s source, short fade in, 0.4 s fade out, stereo, -20 LUFS. |
| `kettle_boil` | `kettle_boil.mp3` | 001 - Electric kettle boiling water.wav | Soundeffects4You | https://freesound.org/people/Soundeffects4You/sounds/217208/ | CC0 | 5.5 s cut from the 3 min 28 s source at 2:47.9, covering the rolling boil and the switch-off click (peak at 2:52.3), 0.3 s fade in, 0.5 s fade out, stereo, -22 LUFS. |
| `coffee_machine` | `coffee_machine.mp3` | Coffee grinder: Baratza Virtuoso Conical Mill Coffee Grinder (grind), Pouring Coffee (pour) | wrinkledsack (grind), Federico_Casazza (pour) | https://freesound.org/people/wrinkledsack/sounds/783963/ and https://freesound.org/people/Federico_Casazza/sounds/538932/ | CC0 (both) | 1.9 s of grinder (3 s on) joined with a 0.1 s crossfade to 1.9 s of pouring (1 s on), fades on each piece, stereo, 3.7 s, -20 LUFS. Two sources, so two credits. |
| `desk_phone_ring` | `desk_phone_ring.mp3` | ring.wav | guitarguy1985 | https://freesound.org/people/guitarguy1985/sounds/53447/ | CC0 | First cycle only (0 to 2.2 s of a 12.8 s source: two bursts, 0.8 s on, 0.4 s off), 0.15 s fade out, mono, -16 LUFS. Synthesised tritone ringer, not a recorded bell. |
| `distant_phone` | `distant_phone.mp3` | derived from `desk_phone_ring` | guitarguy1985 | https://freesound.org/people/guitarguy1985/sounds/53447/ | CC0 | Not downloaded. `desk_phone_ring.mp3` through two cascaded 800 Hz low-pass filters, 8 dB quieter, mono, -31 LUFS. |
| `phone_ringtone` | `phone_ringtone.mp3` | original | none (synthesised) | n/a | Original work, no third-party source or licence question | Phone calls A8, 2026-11-12. Generated with ffmpeg `aevalsrc` (`sin` at 880 Hz and 1175 Hz alternating every 0.1 s, a 0.3 second-harmonic, two sine-shaped 0.8 s bursts in a 3 s cycle), 250 Hz high-pass, 6 kHz low-pass, gain to about -15.4 LUFS, peak -8 dBFS, mono 44.1 kHz MP3 128 kbps, 3.03 s. The cycle ends in silence so the loop seam does not click. Played looped through the sound manager's notification volume while an incoming call rings. |

Loops were checked numerically at the seam (sample step across the join against the rest of the file). The seam is still to be checked by ear in the browser, as the plan says.

## Lodge loops (Eldritch Hacker)

Seven ambience loops for the lodge, OGG Vorbis 44.1 kHz stereo, built by `tools/lodge_ambience.py` (seeded, reproducible). They are fetched on demand: only a scenario whose rooms name them downloads them (`LAZY_LOOPS` in `sound-manager.js`). Loudness is -26 to -33 LUFS, no clipped samples; seams were checked numerically, not by ear.

| Key | File | Source | Licence | What was done |
|---|---|---|---|---|
| `eh_sea_shore` | `eh_sea_shore.ogg` | synthesised | Original work | 24 s, filtered noise swells, -27.2 LUFS |
| `eh_sea_waves` | `eh_sea_waves.ogg` | synthesised | Original work | 18 s, slower and heavier swells, -27.2 LUFS |
| `eh_drips` | `eh_drips.ogg` | synthesised | Original work | 20 s, sparse drips with a damp room tail, -29.2 LUFS |
| `eh_bar_murmur` | `eh_bar_murmur.ogg` | PixelLab `create_sound_effect` (owner's PixelLab account, game use) plus synthesised clinks | Generated for the project | 6 s clip low-passed twice at 900 Hz, re-cut from shuffled 1.5 s grains so no words survive, 18 s, -29.1 LUFS |
| `eh_house_tone` | `eh_house_tone.ogg` | synthesised | Original work | 20 s low house hum, -33.1 LUFS |
| `eh_sea_shore_rain` | `eh_sea_shore_rain.ogg` | synthesised | Original work | the `eh_sea_shore` swells with steady rain over them, 24 s, -26.2 LUFS |
| `eh_sea_waves_rain` | `eh_sea_waves_rain.ogg` | synthesised | Original work | the `eh_sea_waves` swells with steady rain over them, 18 s, -26.2 LUFS |

A room plays one ambience loop, so an outdoor room with `atmosphere` rain names the `_rain` mix in `ambientSound` instead of the plain sea. Rebuild one loop with `--only <key>`; the others keep their files.

Lodge music reuses existing tracks (no new music): playlist `eh` is the five PeaceFolk tracks, `eh_threat` is CutScene Shadow Code 1 then Shadow Code 0, and the credits name Shadow Code 2 from the `end` playlist.

## Finale one-shots (Eldritch Hacker, eh04)

Eight one-shots for the ship's run at Cthulhu, OGG Vorbis 44.1 kHz mono, built by `tools/finale_sounds.py` from seeded noise, oscillators and resonators (no outside source, no AI service; a re-run gives the same files). They are fetched on demand: only a scenario whose `cthulhuFight.sounds` names them downloads them (`LAZY_EFFECTS` in `sound-manager.js`), 177 KB in all. Levelled to -20 to -22 LUFS with true peaks at -4 dBTP or lower, inside the range of `body_fall`, `hit_impact`, `revolver_shot` and `klaxon`. Checked by numbers and spectrograms, not by ear. Spare versions of the roar and shriek are kept outside the shipped assets. The slam reuses `body_fall`.

| Key | File | Source | Licence | What was done |
|---|---|---|---|---|
| `eh_finale_hit` | `eh_finale_hit.ogg` | synthesised | Original work | 1.6 s, a falling-sine thud, wet squelch and stone crack, then steel resonances groaning, -20.1 LUFS |
| `eh_finale_horn` | `eh_finale_horn.ogg` | synthesised | Original work | 2.6 s, a reed tone near 96 Hz through formants, stepping up and grunting down, with an echo, -21.0 LUFS |
| `eh_finale_roar` | `eh_finale_roar.ogg` | synthesised | Original work | 2.5 s, a pulsed throat at 34-52 Hz through moving vowel formants, growl, rattle and bubbles, -21.2 LUFS |
| `eh_finale_shriek` | `eh_finale_shriek.ogg` | synthesised | Original work | 1.5 s, the same throat struck: a sudden bark sagging into a wet falling moan, -21.1 LUFS |
| `eh_finale_groan` | `eh_finale_groan.ogg` | synthesised | Original work | 3 s, the throat falling to 27 Hz under a closing low-pass, with rising bubbles, -22.1 LUFS |
| `eh_finale_splash` | `eh_finale_splash.ogg` | synthesised | Original work | 1.1 s, a noise slap and low thump with spray and bubbles, -22.2 LUFS |
| `eh_finale_drip` | `eh_finale_drip.ogg` | synthesised | Original work | 0.8 s, three fat drops closing in, in a stone reverb, -20.9 LUFS |
| `eh_finale_masonry` | `eh_finale_masonry.ogg` | synthesised | Original work | 4.2 s, stick-slip stone grinding in heaves, slowing, then a boom, knock and crack, -21.2 LUFS |

## Owner's statements (23 December 2026)

These are recorded as the owner gave them. No source page or licence text for them has been added to the repo.

- The game's other sounds are public domain.
- The GNF font (`assets/fonts/gnf*`) is free to use.
