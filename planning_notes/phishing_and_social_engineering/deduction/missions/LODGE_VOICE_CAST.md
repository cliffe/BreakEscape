# eh_lodge voice cast (proposal, design only)

Date 2026-12-03. Nothing was generated, no TTS call was made, and no repo file was edited. Sources read:
`scenarios/eh_lodge/scenario.json.erb` and `ink/*.ink`, `missions/LODGE_REDRESS_PLAN.md` §2.2,
`PERSONAL_QUESTS_PLAN.md` §1-4, `missions/EH_LODGE_PLAN.md` (cast table, d12), `missions/L9_TTS_PLAN.md` §3 and §7,
`missions/DAGON_STORY_PLAN.md` §4.3, the `tts-audio` skill, and the voice blocks in m02, m06, m07 and ca03/ca09/ca12.

## Ground rules applied

- **The house format:** role and age first, then "Speak with a consistent <accent> accent throughout — do not shift to any other
  accent.", then pitch and pace, then manner. The style describes qualities only and names no real person (d12).
- **The voices:** Gemini prebuilt voices only (the app has no allow-list, so it passes the name straight through, PASS3_VOICE_AUDIT).
  Each speaker in the lodge gets a different voice, except Siobhan and her own desk line, and Dagon's stages, which
  are one character.
- **No tells:** the cultists are Quayle and Oduya (EH_LODGE_PLAN cast table). Every suspect's style gets the same three parts: one warm
  quality, one dry or guarded quality, and one ordinary worry. No suspect is "smooth", "low and knowing", "menacing" or
  "sinister". The two cultists are no lower, slower or calmer than the three innocents, and Wrona (innocent) has the gravelliest voice in the cast.
- **Rule 3** does not apply: the handler is a new character, not HaX. The owner's d12 and `lodge_handler_accent` (a) fix the handler
  as deep, deadpan and standard American.
- **Tone:** a seaside Lovecraftian cult mystery. Tense and darkly funny, never gory. The horror lives in Dagon and the robed voices.
  The members sound like a slightly odd local society on an ordinary night.
- `language` is `en-GB` everywhere except the handler (`en-US`, as for m06's American founder; uncertain item U3).

## Who shares a scene (checked for clashes)

| Room | Speakers heard together | Voices |
|---|---|---|
| quay | Net-mender, Handler (call), Siobhan's desk line (call) | Rasalgethi M, Alnilam M (American), Callirrhoe F |
| foyer | Gwen | Sulafat F |
| hall + AV room | Menon, AV technician | Puck M, Laomedeia F |
| bar + kitchen | Kwame, Oduya, Wrona, caterer | Umbriel M, Autonoe F, Algenib M, Pulcherrima F |
| library | Quayle, Hargreaves | Gacrux F, Leda F |
| office + secretariat | Siobhan, clerk, treasurer, IT volunteer | Callirrhoe F, Kore F, Sadaltager M, Zubenelgenubi M |
| undercroft | doormen, figures, Dagon's five stages, Narrator (fed cutscene), Handler (last line) | Enceladus M, Iapetus M, Charon M, Vindemiatrix F, Alnilam M |
| every suspect's verdict beats | Narrator lines inside Quayle/Menon/Oduya/Wrona/Hargreaves ink | Vindemiatrix F against each suspect's voice |

The narrator speaks inside all five suspects' ink and in the fed cutscene. That is why it is female and soft, and not
the house Algenib: Algenib is the best fit for Wrona, and his verdict beats alternate Wrona's lines with the narrator's.

## The cast

| id | Role | Voice | Reason |
|---|---|---|---|
| `narrator` (top level) | Verdict beats, favour confirms, the fed cutscene's cause list | Vindemiatrix (F, gentle) | A quiet storyteller's voice. It sits apart from every suspect and from Dagon, and the cause list lands colder read softly |
| `ded_l_handler` | Eldritch Hacker handler, a voiced call (ring) | Alnilam (M, firm) | d12 and the owner's accent decision. Alnilam is the deepest firm voice that is not used elsewhere in the lodge |
| `ded_l_secretary_line` | Siobhan answering her desk phone (the pretext call) | Callirrhoe | The same woman as `ded_l_secretary`, with a phone-specific scene part, like HaX's phone style |
| `ded_l_netmender` | Net-mender on the quay (hamza_iqbal sprite), flavour only | Rasalgethi (M) | The cast's only West Country voice. Older and laconic, the first voice the player hears, and the one that sets the tone |
| `ded_l_steward` | Gwen Pryce, 63, Welsh, foyer and cloak hatch | Sulafat (F, warm) | The warmest voice in the building, a mum to everyone. L9's pick, kept |
| `ded_l_barman` | Kwame Mensah, 41, Ghanaian British, barman, the pressable witness | Umbriel (M, easy-going) | Relaxed and dry, the bar's straight man. Has to turn flat and cool when pressed (the existing `#delivery` notes) |
| `ded_l_secretary` | Siobhan Doyle, 36, Irish (Dublin), secretary | Callirrhoe (F) | Brisk and watchful. Not Kore, which voiced m02's Belfast nurse Sister Doyle, a name too close to share a voice |
| `ded_l_quayle` | Prof. Harriet Quayle, 68, English, Society chair. **Cultist** | Gacrux (F, mature) | Age and status, played as a fussy, donnish hostess with a dry wit. Nothing knowing in it |
| `ded_l_menon` | Ravi Menon, 34, British Indian, webmaster and AV | Puck (M, upbeat) | Puns and plugs. The most cheerful voice, so his hurt `#delivery` lines land |
| `ded_l_oduya` | Delphine Oduya, 47, British Nigerian, book dealer. **Cultist** | Autonoe (F, bright) | A bright, quick saleswoman, not a smooth one. "Smooth" would read as a tell |
| `ded_l_wrona` | Tomasz Wrona, 56, Polish, harbour pilot. Innocent | Algenib (M, gravelly) | The roughest, slowest voice belongs to an innocent: an honest red herring of sound, not of fact |
| `ded_l_hargreaves` | Mei Lin Hargreaves, 24, British Chinese, PhD student | Leda (F, youthful) | Eager and nervous. Clearly set apart from Quayle (Gacrux) in the shared library |
| `ded_l_clerk` (new; id as built) | Membership clerk (yasmin_chaudhry), gives the archive key on a won conversation | Kore (F, firm) | Procedural gatekeeper. Glasgow adds a Scottish voice to the cast and sets her apart from Siobhan next door |
| `ded_l_treasurer` (new) | Treasurer (nilesh_solanki), owner-return bark | Sadaltager (M, knowledgeable) | An older Mancunian, set apart in age, accent and voice from Menon, the cast's other British Indian man |
| `ded_l_it_volunteer` (new) | IT volunteer (jun_watanabe), owner-return bark | Zubenelgenubi (M, casual) | Young and Geordie. The third distinct voice in the secretariat |
| `ded_l_av_tech` (new) | AV technician (ama_owusu), CCTV desk | Laomedeia (F, upbeat) | A Bristol accent, deliberately not Ghanaian London, so she is not heard as Kwame's echo |
| `ded_l_caterer` (new) | Caterer (camila_ospina), urn and trays | Pulcherrima (F, forward) | Colombian-born and harried. The cast's one Spanish-accented voice, and loud enough to carry over the bar |
| `ded_l_robed_doorman_1/_2` | Robed doormen (one line) | Enceladus (M, breathy) | A hushed funeral usher with a bouncer's script. That is the dark joke |
| `ded_l_robed_figure_*`, backfire | "One of the circle" | Iapetus (M, clear) | A level, hushed recital. Male on purpose: the canonical cultists are both women, so the voice cannot hint which member a figure is |
| `ded_l_manifest_dim`, `_waking`, `_risen`, `_stands`, `_fed` | The shadow of Dagon, then Dagon, Dagon of the Deep, Father Dagon, and Father Dagon in full flood | Charon (M), one voice for all five, with the style rising by stage | One god heard getting closer. Each stage keys its own clip anyway (7 lines in all) |

The ids for the six new NPCs are placeholders (`ded_l_clerk` and the rest). Use whatever ids T1 builds; the net-mender
already exists as `ded_l_netmender`.

## Uncertain choices, with alternatives to sample

- **U1 Dagon (the most uncertain).** Charon. The alternatives to sample are:
  - Orus: firmer, but less depth.
  - Rasalgethi: a more spoken, priestly Dagon. It would move the net-mender to Schedar.
  - Algenib: a wet, gravelly Dagon. Wrona would then move to Orus.
  Separately, there is a choice between a clean voice and baking an FX chain into the clip (rule 11, `tools/voice_fx/bake.py`,
  one line in `targets.json`). A low pitch-down, wet-reverb recipe would carry the "deep, wet, slow whisper" from
  DAGON_STORY_PLAN §4.3 better than any style string. Gemini on its own tends to make "inhuman" sound theatrical, and theatrical can tip into camp.
  DAGON_STORY_PLAN still recommends leaving the foes unvoiced, so this needs the owner's yes before any audio.
- **U2 The narrator.** Vindemiatrix, against the house Algenib (m01-m10). The alternatives are:
  - Schedar (M, even): if the owner wants a male narrator. Wrona keeps Algenib.
  - Algenib: house continuity. Wrona would then move to Orus, and the verdict beats need a by-ear check that the two do not blur.
  - Leave the narrator unvoiced (L9's recommendation, about 30 clips saved). In that case the fed cutscene's cause list is silent between two voiced lines.
- **U3 The handler's `language`.** en-US (as m06) or en-GB (L9's table). Sample one line in each, because en-GB may pull Alnilam British.
  The voice alternative is Rasalgethi (L9's second choice).
- **U4 The robed figures.** Iapetus, or Enceladus shared with the doormen (one hushed voice for every robe, the cheapest option), or
  leaving them unvoiced (L9). Whichever is chosen, no figure voice may be a voice any member uses.
- **U5 Oduya.** Autonoe. The alternatives are Despina and Zephyr. Despina is m02's Bernie: lovely, but "smooth" is the risk to check by ear against
  Quayle. Zephyr is brighter still.
- **U6 Gacrux for Quayle.** Gacrux reads "mature" and so can sound grand next to Leda. The alternatives are Achernar (soft) and Erinome (clear).
  Listen to Quayle and Hargreaves back to back: if either sounds more suspicious than the other, re-pick.

The rest are confident picks, but the skill says a pick is still confirmed by ear on 2-3 sample lines before any batch run.

## Voice blocks (ready to paste)

The top-level narrator, beside `"player"`:

```json
"narrator": {
  "id": "narrator",
  "skipTextValidation": true,
  "voice": { "name": "Vindemiatrix", "style": "Narrator of a dry seaside ghost story. Speak with a consistent British Received Pronunciation accent throughout — do not shift to any other accent. Soft, low-to-mid pitch; unhurried. Quiet, faintly amused, a little uneasy; never theatrical.", "language": "en-GB" }
}
```

The quay:

```json
"voice": { "name": "Alnilam", "style": "An Eldritch Hacker field handler in his fifties, heard over a phone line. Speak with a consistent standard American accent throughout — do not shift to any other accent. Deep, low pitch; slow, dry and deadpan. Completely unimpressed by cults, tides and the uncanny; he has had worse evenings and says so flatly.", "language": "en-US" }
```

```json
"voice": { "name": "Callirrhoe", "style": "The Society's secretary in her mid-thirties, answering her office desk phone. Speak with a consistent Irish (Dublin) accent throughout — do not shift to any other accent. Mid-range pitch; brisk, efficient pace. Polite, busy and watchful; wary of anyone she cannot see.", "language": "en-GB" }
```

```json
"voice": { "name": "Rasalgethi", "style": "A net-mender in his sixties on a cold quay, born and raised in the harbour town. Speak with a consistent West Country (Cornish) accent throughout — do not shift to any other accent. Low, weathered pitch; slow, few words. Laconic and kindly, with a dry local's respect for the sea and the old chapel.", "language": "en-GB" }
```

The foyer, the bar and the kitchen:

```json
"voice": { "name": "Sulafat", "style": "The Society's steward, a Welsh woman of sixty-three on the foyer desk. Speak with a consistent South Wales accent throughout — do not shift to any other accent. Warm, mid-range pitch; chatty pace. Motherly and kind, calls everyone love, cheerfully spooked by the night's oddness.", "language": "en-GB" }
```

```json
"voice": { "name": "Umbriel", "style": "The Society's barman, a Ghanaian British man of forty-one. Speak with a consistent London accent with a light Ghanaian inflection throughout — do not shift to any other accent. Relaxed, mid-low pitch; unhurried. Dry, wry and observant, a good listener who does not like being pushed.", "language": "en-GB" }
```

```json
"voice": { "name": "Autonoe", "style": "An antiquarian book dealer and Society benefactor, a British Nigerian woman of forty-seven. Speak with a consistent London accent with a light Nigerian inflection throughout — do not shift to any other accent. Bright, mid-range pitch; quick, confident pace. Warm, witty and a natural saleswoman, a little guarded about her accounts.", "language": "en-GB" }
```

```json
"voice": { "name": "Algenib", "style": "A Polish harbour pilot of fifty-six, a long-time member of the Society. Speak with a consistent Polish-accented English throughout, thirty years in Britain — do not shift to any other accent. Low, gravelly pitch; slow, plain-spoken. Gruff but kind, dry humour, used to talking over the wind.", "language": "en-GB" }
```

```json
"voice": { "name": "Pulcherrima", "style": "The caterer for Members' Night, a Colombian-born woman in her thirties, ten years in Britain. Speak with a consistent Colombian Spanish-accented English throughout — do not shift to any other accent. Mid-high pitch; fast, busy pace. Warm, harried and practical, talking over an urn and a tray.", "language": "en-GB" }
```

The hall and the AV room:

```json
"voice": { "name": "Puck", "style": "The Society's volunteer webmaster and AV man, a British Indian man of thirty-four. Speak with a consistent British West Midlands (Birmingham) accent throughout — do not shift to any other accent. Upbeat, mid-range pitch; quick pace. Friendly, geeky and over-helpful, a little embarrassed by his own forum.", "language": "en-GB" }
```

```json
"voice": { "name": "Laomedeia", "style": "The AV technician on the CCTV desk, a woman in her forties. Speak with a consistent Bristol accent throughout — do not shift to any other accent. Upbeat, mid-range pitch; easy pace. Practical and cheerful, mildly territorial about her desk.", "language": "en-GB" }
```

The library:

```json
"voice": { "name": "Gacrux", "style": "The Society's chair, a retired English professor of sixty-eight. Speak with a consistent British Received Pronunciation accent throughout — do not shift to any other accent. Mid-range pitch; brisk, precise pace. A fussy, hospitable host with a dry wit, a little tired of chairing and glad to be standing down.", "language": "en-GB" }
```

```json
"voice": { "name": "Leda", "style": "A new member and folklore PhD student, a British Chinese woman of twenty-four. Speak with a consistent southern English (Home Counties) accent throughout — do not shift to any other accent. Bright, higher pitch; quick, chatty pace. Eager, nerdy and a little nervous, apt to over-explain.", "language": "en-GB" }
```

The office and the secretariat:

```json
"voice": { "name": "Callirrhoe", "style": "The Society's secretary, an Irish woman of thirty-six in her office. Speak with a consistent Irish (Dublin) accent throughout — do not shift to any other accent. Mid-range pitch; brisk, efficient pace. Watchful and dry, polite until pushed, with no time for nonsense.", "language": "en-GB" }
```

```json
"voice": { "name": "Kore", "style": "The Society's membership clerk, a British Pakistani woman in her fifties. Speak with a consistent Glasgow accent throughout — do not shift to any other accent. Firm, mid-range pitch; measured pace. Procedural and precise, keeper of the forms, softens a little for anyone who does things properly.", "language": "en-GB" }
```

```json
"voice": { "name": "Sadaltager", "style": "The Society's treasurer, a retired accountant of British Indian heritage in his sixties. Speak with a consistent Manchester accent throughout — do not shift to any other accent. Mid-low pitch; slow, deliberate pace. Courteous and exact, faintly suspicious of anyone near the ledgers.", "language": "en-GB" }
```

```json
"voice": { "name": "Zubenelgenubi", "style": "The Society's IT volunteer, a Japanese British man in his early twenties. Speak with a consistent Newcastle (Geordie) accent throughout — do not shift to any other accent. Mid-range pitch; casual, quick pace. Friendly and slightly flustered, protective of his booking server.", "language": "en-GB" }
```

The undercroft (the foes, if voiced at all):

```json
"voice": { "name": "Enceladus", "style": "A robed doorman at a private rite. Speak with a consistent plain southern English accent throughout — do not shift to any other accent. Soft, breathy, low pitch; slow. Hushed and level like a funeral usher, with a nightclub bouncer's patience.", "language": "en-GB" }
```

```json
"voice": { "name": "Iapetus", "style": "A robed member of a seaside circle, mid-rite. Speak with a consistent plain southern English accent throughout — do not shift to any other accent. Low, hushed pitch; slow, even, almost a recital. Calm and absorbed, as if counting under the breath.", "language": "en-GB" }
```

For Dagon, use one voice on every stage. Only the end of the style changes:

```json
"voice": { "name": "Charon", "style": "An ancient sea god heard through water, rising in a flooded chapel undercroft. Speak with a consistent deep, unplaceable English accent throughout — do not shift to any other accent. Very low pitch; very slow, long pauses. <STAGE>", "language": "en-GB" }
```

| Stage id | `<STAGE>` |
|---|---|
| `ded_l_manifest_dim` | Faint and far below, a fading whisper, too weak to finish the words. |
| `ded_l_manifest_waking` | Drowsy and slow, a vast thing half woken and puzzled. |
| `ded_l_manifest_risen` | Close and resonant, fond and possessive, never shouting. |
| `ded_l_manifest_stands` | Fully present, calm and certain, quietly final. |
| `ded_l_manifest_fed` | Full and pleased, almost tender, gloating softly; never a roar. |

## Notes for whoever applies this

- **Read before applying.** L9_TTS_PLAN §7 still has open questions: whether to voice the handler's thread or only the call (the scenario
  now has `ring` on the handler and a `call` on the desk line, so L9's "not voiced" note is out of date); the two
  `{last_unnamed}` handler lines (rule 2); and whether the foes and the narrator are voiced at all. This cast does not decide any of them.
- The new NPCs' barks ("Can I help you with that?") are keyed per voice. If the three secretariat staff share one bark
  text, that is three clips.
- Rules 1 and 5 still hold: no voice block lands until the dialogue is signed off. The blocks then go in with their clips, in one commit.
