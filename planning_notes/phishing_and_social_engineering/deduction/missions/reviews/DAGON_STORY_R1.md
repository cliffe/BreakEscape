# Dagon story plan: review R1

Reviews `missions/DAGON_STORY_PLAN.md` (3d7abba12), the plan for the owner's `lodge_art_page` note ("update the story
to be about Dagon", `OWNER_ANSWERS_2026-12-03b.md:13`). Written 3 Dec 2026. I checked it against `ICON_BOARD_PLAN.md`
(59cd71dc0), `CULT_PENALTY_PLAN.md` (7fcfea9f9, committed after the Dagon plan), the erb, the lodge inks, the validator,
`game-over-screen.js`, `npc-manager.js` and the lodge JS tests on build/deduction. Plan only; nothing else was edited.

## Verdict: GO with changes

The story is a good fit and the plan is careful. Dagon explains the mechanics better than the Dreamer did. He rises
at high water (the tide bar) and needs enough voices (each named cultist is one fewer), so a solved case raises only
his shadow. The DeepOne handle now makes sense on its own. The text sweep is accurate: every current string I checked
exists where the plan says. The fairness rules hold. Two things must change before it is built. First, the cult
penalty plan, written after this one, rewrites several of the same strings and adds a fifth "Dreamer" stage (DS-01).
Second, the Sworn profile text that S2 edits is being rewritten right now and will become icons (DS-02).

## Claims checked (over 40 strings and 6 code claims)

| Plan item | Where | Result |
|---|---|---|
| S1, S2, S3 (brief), S2 profile copy, S3 `briefText` | erb:59, 4273, 4333 | All present, word for word |
| S4 Codex observations, S5 "THE DEEP WILL NOT ANSWER TOO FEW" | erb:2790, 2797 | Present |
| S6 four `displayName` "The Dreamer" | erb:3122, 3141, 3160, 3179 | Present |
| S7, S8 gate `unauthorizedText`, `confirmDesc` | erb:3243, 3245 | Present |
| S9 to S12 credits (circle line, three handler lines) | erb:3295, 3328-3330 | Present |
| S13 to S15 "Something below ..." hints, and the "chant is thin" anchor for S16 | erb:4488-4491 | Present |
| S17 `doom.description`, S18 aim description | erb:5036, 5402 | Present |
| S19 "It has not seen you ...", S20 dread hint title and message | erb:6558, 6658 (`t_lodge_go_down`, `t_lodge_dread_line`) | Present |
| Kept: "It's down. The gate's yours.", "THE WATER HAS HEARD ...", `rlyeh-society.example`, "Rlyeh Society" | erb:6665, 2799, 3485 and 4633-4869, 4721 | Present |
| F1 to F5 foes header and the `dim`/`waking`/`risen`/`stands` knots | `ded_l_foes.ink`:2, 19, 23, 27, 31 | Present |
| H1 to H3 (`brief_call` "Go on." reply, tide line in `brief_call` and `start`), H4 `sigil` | `ded_l_handler.ink`:103, 107, 126, 418 | Present. H2 is 24 words, as stated |
| Q1 Quayle `right_guilty`, the matching Oduya line | `ded_l_quayle.ink`:228, `ded_l_oduya.ink`:219 | Present; Q1 is inside the `right_guilty` branch only |
| G1 Gwen `gwen_talk_night` | `ded_l_steward.ink`:52 | Present |
| mission.json `description` | mission.json:3 | Present |
| No other Dreamer, sleeping-god, squid or "old god" flavour is left in play text | grep of the erb and every lodge ink | True: only ERB comments and the strings listed |
| The speaker regex has no comma; prefixes resolve by `displayName` | `validate_scenario.rb:1350`, `:1559`; `npc-manager.js:237` | True (the line numbers are off by one) |
| `knockoutMessage` lowercases only a leading "The" (or "One of") | `game-over-screen.js` | True: "Knocked out by the shadow of Dagon." |
| Test pins: 505 (the plan says 503), 546, 548 ("circle" twice on `eh_lodge_missed`), 316 table | `lodge-tide-sim.test.mjs` | True. S9 keeps "circle"; S10 to S12 keep "Your handler" |
| No lodge TTS exists yet | no `eh_lodge` cache folder | True |
| Finale sprites are `male_spy_v2` with the hooded-hacker talk portrait | erb:3125-3183 | True |

No test or bridge pins any other changed string. The only other "The Dreamer" in code is `ko-restart-clarity.test.mjs:85`,
which is a generic example and should stay.

## Findings

**DS-01 (major): the cult penalty plan overlaps this one, and neither mentions the other.** `CULT_PENALTY_PLAN.md`
(7fcfea9f9) was committed after this plan. It edits the same erb keys and inks:
- It adds a fifth stage, `ded_l_manifest_fed`, with `displayName` "The Dreamer, fed" (CP §4). That name has a comma, which
  this plan itself says the speaker regex cannot read (§1.4). Its KO card would read "Knocked out by the Dreamer, fed".
- It adds the brief and `briefText` sentence "Get every call wrong and you may not stop what rises" (CP §5). That clashes
  with S3, which removes "what rises".
- It replaces the whole `doom.description` (CP §5: "... Each mark makes what waits below stronger. ..."), so S17's
  "current" text will be gone.
- It adds new lines with the old wording: "It has fed on every mistake tonight", "The rite was finished. The sea took the
  lodge ...", the credits line "It fed on every mistake.", the backfire hint, and per-call ink beats ("whatever waits below
  wakes stronger") in all five suspect inks.

Fix: add §2.9 to this plan, "Strings from the cult penalty plan", with the fifth stage's name (owner question 2) and the
Dagon wording for each CP line. For example: "you may not stop him", "Each mark makes Dagon stronger", "Dagon has fed on
every mistake tonight", and "whatever waits below" becomes "Dagon wakes stronger". Add a matching one-line note to the CP
plan: "use the Dagon names if DAGON_STORY lands first". The per-call beats appear the same in all five inks, so the parity
rule in §6.1 applies to them. The plan's claim that no shared suspect line changes then needs rewording, because the CP
beats are new shared lines. Write those beats with the Dagon wording from the start, so the five suspects stay identical.

**DS-02 (major): S2 edits text that is being rewritten now, and the owner wants profiles to stay plain.** A third agent is
restoring the lodge's checklist profiles in the erb (owner pick `lodge_profiles_lore: b`). ICON_BOARD §3 then moves the
profiles to the key and `parts`, and replaces the brief's profile lines. Putting lore into the profile ("Dagon's seal")
adds words where the owner asked for fewer and pulls the other way. Fix: drop S2. The profile and brief text stay plain
checklist wording, whatever the restore commits. The "Dagon's seal" lore already lives in H4 (the handler) and S4/S5 (the
Codex). That also removes the rule that keeps the brief and profile copies identical. Re-anchor S1 and S3 after the
restore commit lands; their sentences may move.

**DS-03 (minor): two icon readings in §4.2 would blur at 24 px.** The `sigil` drawn as "a star half under three wavy
lines" is close to `wave-tattoo` ("a single curling blue wave"). The sigil is the one sign that damns on its own, so it
must never be mistaken for half of the Tidemarked pair. Draw the sigil as a dominant star with at most one low wave line,
in a different colour family from the tattoo. For `handle`, choose "an @ with a fin" and drop "a deep one's fish-eyed face
in profile": a face reads as a person, and suspects are the faces on this board. Hand §4.2 to packet A3 with these two
constraints.

**DS-04 (minor): S1 makes the brief longer.** The owner says the game has too much text. S1 adds about 20 words. Tighter: "...
find out who belongs to the circle, the members sworn to Father Dagon, the old god under the harbour. Then go below,
stop the rite and send him back to the deep." Or leave the brief's first sentence alone and name Dagon only in the stakes
line (S3) and the handler's call (H2). The brief still names him either way.

**DS-05 (nit): H4 reads awkwardly.** "A Drowned Star. Dagon's seal, in a members' lodge." Suggest: "A Drowned Star in a
members' lodge. That's Dagon's seal. Whoever carries one has made their choice." (18 words.)

**DS-06 (nit): S7 in the solved tier.** The gate says "while Dagon is on his feet in the circle", but the solved tier
shows "The shadow of Dagon". That is still true enough. "while Dagon is in the circle" fits all four stages with fewer
words.

**DS-07 (minor): the build plan should name the shared files.** `ded_l_handler.ink` is edited by three packets: Dagon (H1
to H4), board C8 (removes `plain_offer`/`plain_read`) and CP-D (the glyph line and the call beats).
`lodge-tide-sim.test.mjs` is edited by Dagon (line 505), CP-S (the fed tier) and possibly C8. The erb brief and stakes
are edited by all three. §5 should say "one packet at a time on these files" and list the order (see the build order
below). The line 505 regex must also take the fed stage's name once CP lands.

**DS-08 (nit): line numbers.** The validator regex is at 1350 (not 1349) and the registry at 1559. The test pin is at
505 (not 503). §5.3 should name the line by its `assert.match(n.displayName, ...)` text.

## The questions asked of this review

- **Coherence and fun.** Strong. Dagon gains power with the tide and needs voices, which matches the bar and the "one
  fewer voice" reward exactly. The shadow-only finale gives a solved case a story reason to be easy. Gwen's nan line
  is the best touch: it seeds the name as folk talk, from a witness who is not a suspect. Keeping every id, knot and global
  makes this a text change, not a redesign.
- **Tone.** Right: wry and eerie, at the seaside. The handler's new lines stay deadpan and do not give him a gender
  either way ("I'll file him under weather" is the highlight). Nothing makes him a woman. The capitalised Codex margin
  line and the four-word foes lines keep the eeriness. Gwen's "nan" is British; the handler's voice is standard American
  (L9). That is fine, because she is local.
- **Fairness.** Holds. Q1 plays only after a right accusation (it is inside the `right_guilty` branch).
  H4 is gated on the sigil cell (`se_intel_lodge_quayle_have_2`) and adds no fact. G1 names nobody. **Hargreaves gets no
  Dagon line**, and none of her current lines carry Dagon or deep-sea flavour that the new story would make stand out. The
  plan's "small tell" about Q1 is real but comes after the verdict.
- **The four finale names.** Keep them. Each is comma-free, under the regex's 31 characters, and reads well on the KO
  card ("Knocked out by the shadow of Dagon." / "by Dagon." / "by Dagon of the Deep." / "by Father Dagon."). A player sees
  only one per run, so it does not matter that "Dagon of the Deep" outranking "Dagon" is not obvious. The fifth (CP) stage
  needs a name: see owner question 2.
- **Naming Dagon in the brief.** Agree. Who serves him is the mystery, not what he is. The owner's art page already puts a
  fish-man on screen, and a hidden reveal would be spoiled by the first undercroft sprite. mission.json keeping the name
  off the public card is a good balance.
- **The "Rlyeh Society" domain.** Keep it. In Lovecraft the Deep Ones serve both Dagon and Cthulhu, so it remains a fair
  nod. Renaming it would touch the mail lure judge (now being ported, LURE_JUDGE_R1) and its tests for no gain to the
  player.
- **Validator and tests.** The plan is accurate, with the extra points in DS-07 and DS-08. Add one check to §6.3: grep the
  erb and inks for `Dreamer` outside ERB comments, ids and globals (`lodge_dreamer_down`, `fb_dreamer_aggro`) after the
  edit. That catches anything CP added.

## Build order relative to the icon board

**Land the Dagon text before the board's lodge data packet (C8), and before the cult penalty's lodge packet (CP-D).
Land it after the in-flight checklist-profile restore.**

- Dagon is text only and depends on nothing. C8 waits for B2 (schema, validator, server) and A2 (placeholder art). CP-D
  waits for CP-T and CP-E1. Landing Dagon first means C8 and CP-D are written against the final story once. The other
  order means a second sweep of their new "Dreamer" and "what rises" lines.
- With DS-02 applied (S2 dropped), Dagon does not touch the profiles, `parts` or the brief's profile lines that C8
  replaces. The two packets meet only in `ded_l_handler.ink`, at different knots: Dagon edits `brief_call`, `start` and
  `sigil`; C8 removes `plain_offer`, `plain_read` and the hub choice. Doing them one after the other is enough.
- Icon art (A3) for `sigil`, `leaf`, `handle` and `wave-tattoo` follows the owner's style pick, which comes later in
  any case. §4.2 is ready to hand over, with DS-03 applied.
- BE0's order (board, cult penalty, redress, Dagon) is a planning and review order. If BE0 keeps it as the build order
  too, this plan needs an R2 after CP-D lands, sweeping CP's strings (DS-01), before anything is edited.

The two plans do not otherwise conflict. The board retires `plain_read`, and this plan leaves it alone. The board's brief
line "The key on your board shows the circle's three marks." sits next to S1 and S3 without clashing. ICON_BOARD §4's
"lodge-only art follows the Dagon story" is answered by §4.2 here.

## Owner questions (at most three)

1. **Name Dagon in the brief, or hold him back as a reveal at the undercroft?** *Recommend: name him in the brief* (the
   plan's choice). The puzzle is who serves him, the fish-man sprite would spoil a reveal anyway, and the Hacktivity card
   stays a mystery.
2. **What is the worst-case "fed" stage from the cult penalty plan called?** It cannot be "The Dreamer, fed" (the comma
   breaks the speaker check, and the Dreamer is gone). *Recommend "Father Dagon in full flood"*: no comma, on the tide
   theme, and the KO card reads "Knocked out by Father Dagon in full flood." The cause lines then begin "Dagon has fed on
   every mistake tonight:".
3. **Should Dagon be heard?** The foes lines are unvoiced under L9. *Recommend: leave him silent for now*, and voice the
   four (or five) short lines in one deep, slow whisper only after the Dagon sprite lands, so voice and art are judged
   together.
