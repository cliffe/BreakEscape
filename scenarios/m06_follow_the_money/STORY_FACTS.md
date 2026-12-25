# m06 Follow the Money: story facts

Status (14 Dec, Phase 0 first version, branch feat/m06-story on cd360080bc): sections 1 to 9 written. Facts marked † come from the digests and were not grepped in the source; "(not found)" means the source has no such line. Everything unmarked was found in the source. The writer stopped at the context limit; the unchecked list is at the end of section 9.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m06_*.ink`): `brief` opening_briefing, `phone` phone_agent_0x99, `boss` satoshi_confrontation, `debrief` closing_debrief, `irina` npc_irina_volkova, `analyst` npc_analyst (Priya), `trader` npc_trader (Dani), `minder` npc_minder (Kemal), `guard` npc_checkpoint_guard, `lerato`, `tomasz`.
- No passwords, PINs, flags, slot numbers, safe codes or door times belong here. Write "(code: see scenario)".
- The scenario folder already holds many design `.md` files; whether the engine serves `.md` from scenario folders was not checked for this file †.

## 2. The night

HashChain Exchange, a mid-size crypto exchange run by the Crypto Anarchists, is the bank for every ENTROPY cell. Its mixer takes Bitcoin in, runs it through Monero and pays it into one of the exchange's own cold slots. SAFETYNET has traced two payments through it: $2.4 million in from Ransomware Incorporated (hospital ransoms pooled) and $847,000 out to the Insider Threat Initiative through TalentStack's wallet. The player (Agent 0x00) goes in one evening as the FCA on a routine supervisory visit to find the wallet every cell draws on. That wallet is The Architect's Fund: $12.8 million in balances, pre-signed by the CEO ("Satoshi Nakamoto II", who signs money as "Satoshi's Ghost") to go out to six cells 72 hours from signing. The player makes two calls: freeze the fund or leave it running under watch, and turn the CTO, Dr Irina Volkova, or detain her. Satoshi is always detained (or knocked out). The debrief is at SAFETYNET headquarters at four in the morning.

### Before tonight

| When | Event | Pointer |
|---|---|---|
| "since January" | About twelve million more from unnamed wallets through the mixer | `analyst` "Another twelve million or so since January" |
| "this summer" | Ransomware Inc pays $2.4M in, one payment | `brief:money_explanation` "$2.4 million in one payment this summer" |
| 14 Jul, 29 Jul, 03 Aug | The three ENTROPY-tagged deposits into the mixer (about $4.28M) | `sc` Priya's analysis note (transcript part 2) † |
| Jul to Aug | Irina's ledger holds on the three deposits, each released on CEO instruction ("Do not release" typed three times) | `sc` hold log "Jul - Aug" †; `irina:ledger_leverage` "I typed it three times" |
| 02 Aug | $847,000 to the Quantum Dynamics job budget address | `sc` Priya's note † |
| "last week" / Tuesday, late | Advances, $3.2M split six ways; the release for the balances signed on Satoshi's device, "Signed: Tuesday, late ... Broadcast: scheduled, 72 hours from signing" | `sc` signing log (no calendar date); fund document "Advances paid (last week)" and "Goes out on its own in 72 hours". The VM copy says "(4 August)": VM-side, owner call G2 |
| "a week ago" | Satoshi's date for the advances | `boss:immediate_impact_response` "The advances went out a week ago" |
| "Fortnight ago" | Irina took the flagging off Priya † | `analyst` "Fortnight ago" † |
| seven years ago | Dr Adrian Tesseract walks out of SAFETYNET | `debrief:identity_found` "Walked out seven years ago" |

The year is never spoken. No calendar date is given for tonight (see section 9, item 2).

### Tonight (clock times)

| Time | Event | Pointer |
|---|---|---|
| evening | Player arrives; the guard says "Evening." | `guard` "Evening. Floor's restricted."; `brief` "Tonight we chase the money" |
| late | Kemal: "The FCA. At this hour." | `minder:talked_past` |
| tonight | Irina's promise: pool keys and wallet map "to your handler tonight" | `irina:recruit_accept` |
| 72 hours (one clock, no "tomorrow night") | Balances go out | `sc` signing log, fund document "in 72 hours", HaX texts; `boss` "Seventy-two hours"; `debrief:strategic_impact` "inside 72 hours" |
| From the CEO's wing alarm | The sweep: he can't cancel the pre-signed payout, but he can send it early, into fresh wallets, $3.2M a time | `sc` `transfer_started` HaX text, `fund_sweep_1..3` timers |
| "twenty minutes out" | Police at the call-in | `phone:extract_call` |
| 04:00 | Debrief at HQ | `debrief:debrief_location` "four in the morning" |

### Order of play and triggers

1. Briefing (Netherton, Nightshade, HaX) in reception; sets `briefing_played`, completes `receive_briefing`. HaX's cover text 3 s after it closes.
2. Checkpoint guard: FCA cover plus "Dr Volkova. The CTO." sets `guard_waved_through` and opens the trading floor. Picks seen: `guard_caught`, `guard_grace`, back to the lobby; `cover_strained` (`sc` "The guard saw your picks").
3. Trading floor: Irina (cover, badge, wordlist, research). Her first close sets `exchange_infiltrated`. HaX no longer texts "She might want out" or the analysts pointer on that close (PX R1 M2). If she was suspicious, the cover strain still lands (17.5 s).
4. Volkova's office (CTO badge, lent or cloned): the Architect email and her research note.
5. Blockchain lab: Priya's write-up (`found_blockchain_evidence`); Dani on the floor (optional).
6. Server room (passphrase from the noticeboard rule plus Irina's wordlist): four VM flags. Flag 2 makes the drop-site send its ledger compliance-holds extract; flag 3 makes it send its door-controller extract (data-centre code); flag 4 brings the vault account's release authorisations and slot index (`found_wallet_keys`, id kept). Neither extract is a file on the VM, and the signing keys stay off the vault host, as the VM's custody procedure says.
7. Data centre: settlement log and custody console. A correct slot sets `found_architects_fund`; a first wrong slot warns, a second trips the console (`console_tripped`) and strains the cover.
8. Executive badge from Irina (once the fund is found) or HaX's relayed copy; the wing east of the data centre; Kemal.
9. Satoshi's office: confrontation, freeze or watch (`assets_seized` / `monitoring_enabled`, both `assets_decided`), detention. Optional: signing case (print off the press clipping), the executive safe (`executive_safe_opened`, identity file `architect_identity_found`).
10. Both decisions plus all four flags set `ready_to_extract` (13.5 s text); "I'm done here. Call me." on the phone, then "Bring me in." in the call (one tap, "I'm done here. Bring me in.", once the safe's file is read); debrief; credits.

## 3. Cast

Pronouns: "text" = in player-visible text; "style" = only in voice style or comments.

| Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|
| Agent 0x00 (player) | SAFETYNET agent; cover: FCA supervisor | none | starts in reception | n/a | n/a |
| Agent HaX | Handler | none in m06 text | HQ | briefing and debrief in person; phone texts and calls | Aoede (three NPCs: briefing, phone, debrief) |
| Director Magnus Netherton | SAFETYNET director | he (`sc` gender) | briefing only | in person | Charon |
| Agent 0x47 'Nightshade' | SAFETYNET analyst | none | briefing only | in person | Enceladus |
| Dr Irina Volkova ("Dr. Irina Volkova" in speaker tags and credits; "Volkova" to HaX) | CTO; built the mixer | she (text) | trading floor; office west off it | in person | Kore, light Russian accent, mid-thirties |
| "Satoshi Nakamoto II" / "Satoshi Nakamoto the Second" / "Satoshi's Ghost" / "Mr Nakamoto" (Kemal) | CEO; leader of the Crypto Anarchists | he (text) | corner office, executive wing | in person | Umbriel, San Francisco accent, early forties |
| Kemal Aydin | Satoshi's minder; former bank vault security chief | he (text) | executive wing corridor | in person; phones Irina | Iapetus, Hamburg German accent, late fifties |
| Checkpoint Guard (no name) | Contract security | he (text) | security checkpoint | in person | Alnilam, South London, forties |
| Priya Raghavan | Blockchain forensics analyst | she (text) | Blockchain Analysis lab, east off the floor | in person | Leda, Leeds, mid-thirties |
| Dani Okonkwo | Trader | he (text) | trading floor | in person | Puck, Peckham, early twenties |
| Lerato Dlamini | Night floor coordinator | she (style) | trading floor | in person; barks | Gacrux, Durban |
| Tomasz Wisniewski | Evening app-support lead | he (style) | trading floor | in person | Algieba, light Polish accent, fifties |
| Narrator | Scene directions | n/a | n/a | n/a | † |

Unseen: The Architect (email from architect@entropy.onion; identity guessed as Dr Adrian Tesseract at 87%); Torres and Elena (m05 carry-over lines in `brief`); police officers ("Two officers, very quiet", Tomasz †); the guard's wife (`debrief:cover_and_staff` "has a wife who wants to know why he's in A&E").

## 4. What each character knows, and when

Cover = what the character believes the player is.

### Agent HaX
- Start: the two payments, HashChain, the Crypto Anarchists, Satoshi ("True believer. Nobody turns him."), Irina's profile ("She might turn"), the cover and its weakness ("It won't survive a phone call to the FCA"), "a wallet every cell draws on", and the clock only as "The wallets we watch have gone quiet" (`brief`). Kit: picks, RFID cloner, print kit; "No PIN cracker this time" (transcript).
- Learns with the player, by gates: Irina's first close (`exchange_infiltrated`); Priya's write-up (`blockchain_debrief_available`, `phone:on_blockchain_discovered` "TalentStack's $847,000 and six advances"); the fund and its signer (`phone:on_architects_fund_discovered` "Satoshi's Ghost ... Not Ghost Protocol"); flag 4 (`phone:on_network_complete` "the recovery keys are in your kit"); each decision (timed texts in `sc`); Tesseract's name ("Tesseract. ...Bring that page out with you").
- Says the 72-hour figure only after the fund is found (`sc` "$12.8M in the wallet, six cells, seventy-two hours"; `phone:coordinated_attack`).
- Will not choose: "The call's yours." Recommends watching: "Watch it. The payout is pre-signed, so we map every cell it reaches, and he can't pull it back." (`phone:handler_recommendation`).
- Can rebuild Irina's office and executive badges "from the reader logs" and send her wordlist once she is KO'd or taken (`phone:relay_*`).
- Debrief: knows every outcome; was one of Tesseract's students (`debrief:personal_connection`).

### Satoshi Nakamoto II
- Before the player reaches him: knows the cover state ("Somebody here rang the FCA tonight." / "I had you checked anyway"); knows the player is SAFETYNET in every case ("SAFETYNET, right?" `boss:start`); knows Kemal's state (heard him fall, "Kemal walked out, didn't he?", "Kemal rang Irina", "I hear"); knows Irina's state at the arrest ("on the trading-floor carpet, I hear", "in handcuffs"). See section 9, items 5 and 6. Channel lines for m4 and m7 (Irina in handcuffs; SAFETYNET after a clean check) belong in `ink/m06_satoshi_confrontation.ink`, which slice B owns.
- Says the fund amount only if `found_architects_fund`; otherwise "you don't know which wallet is mine".
- Admits "Satoshi's Ghost" only when the player names it: "'Nakamoto the Second' is for the brochure. The Ghost is who pays for things." (`boss:ghost_name`).
- Resists arrest with no evidence shown ("Make me.", fight). Otherwise always detained after the fund decision ("He stands and holds out his wrists").
- Final question sets `satoshi_stance` (rejected, wondered, refused); the debrief reads it.

### Dr Irina Volkova
- Cover: takes the player as the FCA ("You must be the FCA."). Trust starts at 0. A curt opener sets `irina_suspicious` †.
- Guesses the player is not FCA when shown the fund's authorisation line, before any reveal: "You're not from the FCA. ...No. Don't tell me yet." (`irina:exec_badge_handover`, gated `not recruitment_offered`).
- Learns SAFETYNET at `reveal_identity` ("You put your SAFETYNET credentials on the desk").
- Knows: Satoshi's safe code and its logic (tells it only on recruit, and not if the safe is already open); the real fund slot and the auditors' decoy; the pool's hold; that she placed and released the holds; that the readers on Satoshi's floor were hers and she kept the spare executive badge. Gives the executive badge once the fund is found, whatever her trust.
- Thresholds (trust): wordlist ≥15, badge lend ≥25 with cover intact or ≥35, recruit ≥35 with `shown_casualties` †(partly checked: recruit gate found). Notes and ledger routes recruit with no trust gate.
- Never learns: the freeze or watch outcome (no line) †.

### Kemal Aydin
- Cover: lets an FCA visitor through if `cover_strained` and `saw_picks` are both false. Otherwise "Mr Nakamoto's phone has been ringing about you. The FCA has no file on you." (or "The FCA does not carry picks.").
- Learns the casualty figure only from the player (`minder:casualty_line`), then walks out, not detained.
- Phones Irina to vouch only if she is recruited and not KO'd.

### Checkpoint guard
- Knows only his list: "Dr Volkova. You're on the list." "Nobody sees the CEO." † Sees picks (`guard:on_lockpick_seen`). Never hostile †.

### Priya Raghavan
- Knows the round sums, three named ENTROPY wallets, the match method ("Same amount less the cut, after the hold"), that the transaction server in the data centre holds the cut, hold and credits, and that she is not allowed in (transcript; `analyst`).
- Does not know what the money pays for. Learns only if told after `satoshi_confronted` (`analyst:told_what_she_drew`, sets `analyst_told`) †.

### Dani Okonkwo
- Flagged the wallets in his daily report; "She said she's on it" †. Irina "stressed lately ... won't say what" (transcript). Reacts to Irina's news once per change †.

### Lerato and Tomasz
- Ambient; know nothing of the operation †. Lerato's exchanges after Irina is taken ("Nobody has told us a thing.") and after the seizure ("Ten minutes and this phone won't stop.") †. Her exchange after Satoshi (`ex_floor_after_satoshi`, "More police ... Again") plays only on the detained route: its gate needs `monitoring_enabled` and `irina_taken` (office-life delta 6.3). After a hit on anyone on the floor the pools and exchanges go silent, the machines switch off, and a talk to Lerato or Tomasz opens on one upset line ("Stay back. I saw what you did." / "Please keep away from me.") then exits.

### The Architect (document author)
- Email to Irina: "Phase 2 Funding Appreciation"; "Phase 3 approaches; funding distribution in 72 hours"; $500,000 (BTC) to her on completion; P.S. on the CEO's safe (transcript). Knows Irina by name.

## 5. World facts

Places: reception lobby (start), security checkpoint, trading floor, Volkova's office ("Dr. I. Volkova, CTO", west off the floor, CTO badge), Blockchain Analysis lab (east off the floor), server room (passphrase door off the floor), data centre (north door of the server room, PIN from the door-controller export), executive wing ("east of the data centre"; Kemal: "Who let you up?"), Satoshi's corner office. The map is one level: HaX names the executive wing, not "upstairs" (STORY_FACTS #9 settled).

Organisations: SAFETYNET; ENTROPY and its cells (Ransomware Incorporated, Insider Threat Initiative, Social Fabric, Zero Day Syndicate wallet †, Ghost Protocol, TalentStack as a wallet); the Crypto Anarchists; the FCA; HashChain Exchange ("Operation LEDGER" in the ticker †).

| Figure | Value | Pointer |
|---|---|---|
| The Architect's Fund, balances | $12.8M | `sc` credits, fund doc; `phone`; `boss` "Twelve point eight million"; `debrief` |
| Advances | $3.2M, six ways, "last week" | `sc` fund doc |
| Ransomware Inc payment in | $2.4M | `brief` |
| TalentStack / Insider Threat Initiative out | $847,000 | `brief`; `phone` |
| Cells paid | six | `sc` ticker "SIX CELLS"; `debrief` "split across six cells" |
| Clock | 72 hours (from signing, per the device) | `sc` signing log, custody file, email; `phone`; `debrief` |
| Projected dead | 350 to 600, "the cells' own estimates" | `boss`; `debrief:fund_implications`; `minder` |
| Irina's fee from The Architect | $500,000 (BTC) | `sc` email |
| Architect identity | Dr Adrian Tesseract, 87% "by Satoshi's sum" | `sc` credits; `debrief` |
| Irina's papers | 37 papers, 2,847 citations | `sc` research notes; `brief` |
| Kemal's service | thirty years | `minder`; `boss` |
| Daily volume | $847M † / "Eight, nine hundred million a day" † | `sc`; `trader` |
| Mixer cut and minimum hold | (see scenario; puzzle values) | `sc` pool config |
| Wordlist hit rate | 61 per cent † | `irina` |

Not real (said in game, not true in the story): the FCA visit; "Nakamoto the Second" ("for the brochure"); the decoy slot Satoshi "shows auditors"; Facilities' "routine" spare badge.

## 6. Outcomes

### Fund

| Route | What happens | Cost | Stated in |
|---|---|---|---|
| Freeze (`assets_seized`; needs fund and the vault's release authorisations) | $12.8M into a SAFETYNET wallet; advances already gone | ENTROPY knows SAFETYNET was inside; HashChain finished | `sc` text "ENTROPY will notice by morning"; `boss` "on every forum by morning"; `debrief` "We won't get in again", "HashChain's finished and the mixer's dark"; credits "FROZEN: $12.8M moved into a SAFETYNET wallet" |
| Watch (`monitoring_enabled`) | Release fires; every recipient tagged; exchange stays open under watch | The money reaches the cells; "the operations on that page go ahead" | `sc` "every address it pays lights up on my screen"; `boss`; `debrief` "The exchange stays open under watch"; credits "WATCHED" |
| Satoshi KO'd first | HaX asks by phone (`phone:on_satoshi_ko`), sticky until answered | as above | `phone` |

### How the fund was found (debrief and credits)
`irina_confirmed_slot` "Volkova confirmed the slot"; `console_tripped` "working the console until it gave"; no write-up "Lucky, or good"; else "You traced the fund yourself" (`debrief:architects_fund_discussion`; `sc` credits).

### Irina

| Route | What happens | Stated in |
|---|---|---|
| Turned (`irina_recruited`) | Gives the mixer; pool keys and wallet map promised | `sc` "She's turned."; `debrief` "You turned her"; credits "Turned; gave up the mixer tonight" |
| Detained (`irina_arrested`) | Police collect her; `irina_taken` on the player's next room entry | `sc` "Police are on their way for her"; `debrief` "Laundering, conspiracy, terrorist financing"; "while you were still working the building" / "after you'd gone" |
| KO'd (`irina_ko`) | "Fine in a day ... Charged within a week."; asset lost | `debrief:irina_ko_path`; HaX KO texts (four, per fate) † |

### Satoshi
Detained in his office (credits "IN CUSTODY"; `debrief` "nobody outside that van knows it yet" on watch) or KO'd ("still out cold on his office floor").

### Kemal (debrief order: ko, hostile, walked, vouched, passed, challenged)
In custody after KO or a fight; walked out, not in custody, after the casualty line; vouched for by Irina; let the player pass; turned the player back (`debrief:exchange_aftermath`).

### Cover
`cover_strained`: debrief "HashChain rang the FCA, and that might cost us the next job"; credits "strained; somebody at HashChain rang the FCA"; FCA letter "The FCA wants to know who was using its name tonight". Held: "Only Satoshi thought to check" (if Satoshi spoke) or "Nobody at HashChain thought to ring the FCA".

### Staff KOs
Okonkwo, Raghavan, the guard: "None of them were in on it." Lerato and Tomasz KOs appear in credits only †. A hit short of a KO (office-life delta): credits "Struck; had done nothing wrong" for Dani, Lerato, Tomasz and Priya (and "left alone" is withheld for Dani and Priya); Irina gets "Hit, though not knocked down" beside her fate line. HaX sends one text for any hit on staff ("Leave HashChain's staff alone ...") and three for a hit on Irina (fate open, fate open with the money settled, fate settled). Struck records clear on a Restart, so a calmed NPC reads "left alone" again.

### Architect identity
Safe file taken: Tesseract, "Our chief strategist, once". Safe opened, file left: "You opened Satoshi's safe and left the file in it". Safe shut: "You left Satoshi's safe shut." (`debrief:identity_missing`; `phone:extract_call`; `sc` call-in variants).

## 7. Choices and consequences

| Choice | Globals set | Read by |
|---|---|---|
| Guard: FCA and Volkova | `guard_waved_through` | credits |
| Picks seen by guard | `guard_caught`, `guard_grace`, `cover_strained` | phone first call, credits, Irina badge gate, Kemal |
| Irina opener | `irina_suspicious` † then `cover_strained` on close | debrief, Kemal, Satoshi |
| Badge: borrow, clone or HaX's relayed copy | `irina_badge_obtained` / `irina_badge_cloned` | debrief: "lent" only when she was never KO'd, taken or struck (the relay needs one of those), and "a regulator they've just met" only without `recruitment_offered`; otherwise "And you got hold of her office badge." |
| Irina: turn, detain, KO | `irina_recruited`, `irina_arrested`, `irina_ko`, `irina_fate_decided` | Kemal vouch, Satoshi, Priya †, Dani †, debrief, credits, ready latch |
| Slot check with turned Irina | `irina_confirmed_slot`, `slot_checked_visit` | debrief, credits |
| Console wrong slots | `console_warned`, `console_tripped`, `cover_strained` (2nd strike) | debrief, credits, phone |
| Kemal | `minder_passed`, `minder_vouched`, `minder_walked`, `minder_challenged`, `minder_ko`, `minder_hostile` † | Satoshi, debrief, credits |
| Fund | `assets_seized` / `monitoring_enabled`, `assets_decided`, `asset_decision_deferred` | debrief, Lerato, music, ready latch |
| Satoshi's last answer | `satoshi_stance` | debrief |
| Safe | `executive_safe_opened`, `architect_identity_found` | debrief, phone, Irina, call-in text, m07 export |
| Told Priya | `analyst_told` | debrief |
| FCA letter (three of ten) | `fca_right` (ink only) | debrief verdict |

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| `cover_strained` | Someone at HashChain has rung (or will ring) the FCA | `sc`: Irina's first close if suspicious; guard caught; guard KO; Dani, Priya or Irina KO; second console strike | phone, Irina, Kemal, Satoshi, debrief, credits |
| `irina_ko` | Irina knocked out | `sc` `globalVarOnKO` on irina_volkova | phone, Priya, Dani, Kemal, Satoshi, debrief |
| `irina_taken` | Detained Irina collected by police | `sc` room_entered loop on every room but the trading floor, once `irina_arrested` and not KO'd | phone relays, Dani, Lerato, debrief |
| `trader_struck`, `lerato_struck`, `tomasz_struck`, `analyst_struck`, `irina_struck` | The player hit that NPC and did not (yet) knock them out. False to true on `npc_attacked`; back to false on a Restart (`npc_hostile_state_changed` with `reset`) | `sc` HaX mappings appended last (office-life delta 4.1) | credits, phone ink (`irina_struck`: relays open, "How do I play Volkova?" hidden), HaX texts |
| `floor_staff_upset` | Someone on the floor was hit or knocked out; the floor goes quiet | `sc` HaX: the four floor `npc_attacked` mappings, Irina's, and the four floor `npc_ko` mappings; cleared on a Restart only while `floor_staff_ko` is false | floor pools, exchanges, machines `offWhen`, mapped breaks, Lerato and Tomasz upset openings |
| `staff_struck` | A staff member (not Irina) was hit; latches one HaX text | `sc` HaX `npc_attacked` mappings for Dani, Lerato, Tomasz, Priya | HaX text only; never cleared |
| `assets_seized` | Fund frozen | ink only: `boss:seize_assets`, `phone:satoshi_ko_choice` | debrief, Satoshi, Lerato, credits, m07 export |
| `monitoring_enabled` | Fund left running, tagged | ink only: `boss:enable_monitoring`, `phone:satoshi_ko_choice` | debrief, Satoshi, credits, m07 export |
| `executive_safe_opened` | Safe opened (file maybe left) | `sc` item_unlocked on executive_safe | debrief, phone, Irina, call-in text |
| `architect_identity_found` | Identity file taken | `sc` onPickup of the identity file | debrief, credits, m07 export |
| `satoshi_ko` | Satoshi knocked out | `sc` `globalVarOnKO` | phone, debrief |
| `exchange_infiltrated` | Irina's first conversation closed | `sc` | HaX KO text, debrief |
| `found_architects_fund`, `found_wallet_keys` | Fund found; release authorisations in hand | `sc` † | every decision gate |

## 9. Open inconsistencies

1. **How long the watch runs.** `sc` endGoal: "whether $12.8M is frozen tonight or watched for weeks". Player text says 72 hours (`sc` ticker "SIX CELLS. SEVENTY-TWO HOURS."; credits "72 hours. Six cells."; HaX text "six cells, seventy-two hours"). `boss:strategic_explanation` adds "you spend a year on surveillance". Partly real: the endGoal is not player text, but "weeks" and "a year" describe the watch, 72 hours the payout. Suggest: endGoal "frozen tonight or left to pay out under watch".
2. **When the 72 hours started.** Resolved 16 Dec (VM e2e G3): one clock, 72 hours. The signing log says "Signed: Tuesday, late ... 72 hours from signing" (no calendar date); the fund document says "Advances paid (last week)" and "in 72 hours"; Satoshi's deferral says "Seventy-two hours" and "The advances went out a week ago"; HaX and the debrief say 72 hours. No line says "tomorrow night" or "tonight" for the release. Still open: the VM's fund document carries "(4 August)", which belongs to the owner's G2 call.
3. **Who rang the FCA.** `phone:first_call_choices` "Then he'll ring the FCA" (the guard); `sc` texts "The guard saw your picks. He'll ring the FCA", "Somebody will find him and ring whoever sent you", "Someone on that floor is going to ring the FCA", "Somebody's phone just buzzed" (console), "If she asks around" (Irina); `phone:recap` "a reason to ring the FCA"; `minder` "Mr Nakamoto's phone has been ringing about you"; `boss` "Somebody here rang the FCA tonight"; `debrief` "HashChain rang the FCA"; credits "somebody at HashChain rang the FCA". Looks worse than it is: the guard is HashChain's contract security, so "HashChain rang" covers him. Real gap: one flag stands for both "may ring" and "rang", and on the Irina and console routes nobody is shown ringing. Suggest: the debrief names the source by setter, or Satoshi's line says "Somebody here gave me a reason to check".
4. **FCA verdict at 0 right.** `debrief:fca_verdict` else-branch "One of those would stand up." covers 0 and 1 right. Only looks so: ten options, two wrong (`fca_letter` "Eight are real"), three picks, so at least one is always right. No fix needed; a comment would stop the next reader flagging it.
5. **How Satoshi knows Irina's and Kemal's outcomes.** Channels shown: "I heard Kemal hit the floor", "Kemal walked out, didn't he?", "Kemal rang Irina" (Kemal's call is on screen in `minder:irina_vouches`), "Kemal turned you away, I hear" (Kemal is outside his door). No channel: `irina_recruited` without the vouch ("That's why she betrayed us, isn't it?", an inference he could make from the player's words); "Irina thought so too. Look where it got her." for arrested or KO; "Irina is on the trading-floor carpet, I hear" and "Irina in handcuffs" (`boss:arrest_finale`). Partly real: the police came for Irina (HaX text) and floor KOs are noisy, but nothing shows it reaching him. Suggest: one phone buzz or Kemal line ("Police on the floor. They took the doctor.") before the confrontation. PX R1 m4 and m7 add Satoshi channel lines for the arrest and the SAFETYNET check; those lines live in slice B's confrontation ink.
6. **Satoshi says "SAFETYNET, right?" when the cover held.** `boss:start` after "Your paperwork was good. I had you checked anyway." A check would show the FCA has no file, not who the player is. Real, small. Suggest: "So who are you? ... SAFETYNET, then." or keep and have the debrief note it.
7. **One CEO or two.** Same man: `boss:ghost_name` "Yes. Satoshi's Ghost. ... 'Nakamoto the Second' is for the brochure."; `irina` "He signs the money with that name"; `phone` "Satoshi's Ghost. The Crypto Anarchists' leader, and the man in the corner office in the executive wing." Resolved. Naming risk: "Ghost Protocol" is a paid cell on the same page (`phone` "Not Ghost Protocol") and m02's ransomware operator is "Ghost"; HaX says the disambiguation once: the `ghost_told` flag in the phone ink covers both `on_architects_fund_discovered` and `on_satoshi_ko`, whichever plays first.
8. **"You closed one exchange" on the watch route.** Fixed with PX R1 m8: gate `boss:mission_complete` on `assets_seized`; on watch, "You can watch one exchange. The Architect keeps spares." Slice B owns that ink. On watch the exchange "stays open under watch" (`debrief:exchange_aftermath`).
9. **Upstairs or east.** Settled (owner call TAKEN): drop "upstairs" and name the executive wing. HaX phone recap and fund call now say the executive wing. Flag-3 text: "Get it before the executive wing." Scenario texts at the old 1385/1757 spots (now wing-without-wallet and Irina arrest) do not say "upstairs". Debrief "I'll be explaining that one upstairs" stays: it means HQ. Person-chat "upstairs" / "Who let you up?" / "on their way up" remain for slice B.
10. **Email phase.** `sc` email subject "Phase 2 Funding Appreciation", body "Phase 3 approaches" †(subject checked). Possibly intended (thanks for phase 2, funding for phase 3). Suggest: leave or make the subject "Phase 3 Funding".
11. **Two HaX texts on Irina's first close can disagree.** Settled with PX R1 M2: the "might want out" text is gone. The suspicious-close strain text remains.
12. **Digest error, recorded so it is not reused.** Digest B says the third wrong console slot sets `console_tripped`. Source (`sc` "second and later strikes: console_tripped"): the second strike trips the console and strains the cover.
13. **Name forms.** "Dr Irina Volkova" (HaX, player options) vs "Dr. Irina Volkova" (speaker tags, credits, task text). "Satoshi Nakamoto II" (tags, credits) vs "Satoshi Nakamoto the Second" (`brief`, `debrief`, Satoshi's own "Nakamoto the Second"). Spoken forms match; tags are display only. Suggest: leave.
14. **Setters checked (from the brief).** `irina_taken`: `sc` room_entered loop over every room except the trading floor, once `irina_arrested` and not `irina_ko`. `irina_ko`: `globalVarOnKO` on irina_volkova. `assets_seized`: ink only (`boss:seize_assets`, `phone:satoshi_ko_choice`), never `sc`. `cover_strained`: six `sc` mappings (Irina close, guard caught, guard KO, Dani/Priya/Irina KO loop, second console strike); no ink sets it. No conflict.

Unchecked at the stop (context limit): Priya, Dani, Lerato and Tomasz lines and gates (digest D only); Irina's trust thresholds other than the recruit gate; the hub badge and wordlist knots; the guard ink; `minder_hostile`'s setter (`#hostile:satoshi_minder` in `minder:goes_hostile`, global not found); credits lines other than the fund, FCA and call-in ones; the Architect email body and the dates in Priya's note (transcript and digest B only); whether `.md` files in scenario folders are served to players.

- R5 trivials: the call-in clock ("twenty minutes out") is said once, hub path included (`extract_offered`); the pre-signed payout is mapped in `handler_recommendation` only (the fund call says "Every cell that draws on it shows itself"); the minder line names Satoshi; the checklist toast reads "Volkova's audit list shows which words her people pick" so it stays true once the player holds the list.
