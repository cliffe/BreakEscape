# m02 Ransomed Trust: story facts

Status (6 Dec, after the facts-fixes pass): sections 1 to 9 complete. Pointers were grepped against the source; any still marked † were not confirmed, and "(not found)" means the source has no such line. Everything unmarked was found in the source.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m02_*.ink`): `brief` opening_briefing, `hax` phone_agent0x99, `ghost` phone_ghost, `closing` closing_debrief, `relay` object_press_terminal, `kim`, `gary`, `bernie` npc_receptionist, `val` npc_security_guard, `doyle` npc_ward_nurse, `raval` npc_roaming_nurse, `asset` (Reeves), `bed2`, `bed4`, `bed5`, `ernesto`, `hodan`.
- No passwords, PINs, flags or codes belong here. Write "(code: see scenario)".

## 2. The night

St. Catherine's Regional Medical Centre lost every clinical system at 02:47 on Friday 15 November to ransomware run by Ghost, operator of the ENTROPY cell Ransomware Incorporated. Forty-seven patients are on life support on generator power, watched by hand. Ghost got in through a backup server the IT administrator, Gary Whitlock, had warned about seven times; the CTO, Dr Kim, deferred the £85,000 replacement. An inside man, night security supervisor Graham Reeves, held doors open during two fake fire drills. The player (Agent 0x00 of SAFETYNET) arrives as the "external security consultant" Dr Kim asked for, loses that cover to a phone call from Reeves, reaches the backup server, survives Ghost's strike on a Ward 3 drug pump, then chooses how the wards come back (pay, offline keys, both key sets, or Ghost's free keys) and whether the evidence goes public.

### Before tonight

| When | Event | Pointer |
|---|---|---|
| 2010 | Trojaned release of the backup server's file-transfer software | `brief:q_zds` "since 2010"; `gary:open_professional` |
| 2019 | Vendor support ended. Gary won an isolated controller for the server room reader | `gary:keycard_request` "I argued for that in 2019" |
| 17 May | Gary's first formal warning (his daughter Emma's seventh birthday) | `gary:discuss_warnings` "Seventeenth of May"; `gary:discuss_family` "turned seven in May" |
| July ("the summer") | Reeves first appears on nights | `kim:hub` "every night since the summer"; `val:discuss_reeves` "since about July" |
| Fri 4 Oct, 02:30-03:00 | First unannounced "fire drill". ENTROPY's device goes onto the network | `sc` "Fri 4 Oct"; `ghost:start` "six weeks ago, during a fire drill" |
| Fri 8 Nov | Seventh warning, copied to the board secretariat | `sc` "Dated 8 November"; `gary:show_the_email` |
| Tue 12 Nov | Board defers the server 7 to 2 and approves the scanner; Kim replies telling Gary to stop escalating | `gary:discuss_warnings` "Last reply came on Tuesday", "Board voted seven to two"; `ghost:ghost_confirms_calculations` "on Tuesday this board" |
| Tue 23:00 | Last clean backup snapshot | `sc` "Tue 23:00" |
| Wed 21:12 | Ransomware dropper staged | `sc` "dropper staged Wed 21:12" |

The year is never spoken. Documents imply 2024 ("FY2024" in `relay`; deferral "to the 2025/26 financial year" `sc`).

### Tonight (clock times)

| Time | Event | Pointer |
|---|---|---|
| 22:00 | Reeves's post shift starts (22:00 to 06:00) | `sc` "SHIFT: 22:00" |
| 22:40 | Gary on site; at his desk "since half ten" | `sc` "since half ten"; `bernie:offer_key` |
| 23:15 | Dr Kim on site | `sc` visitor log, Val's notebook |
| 02:30-03:00 | Repeat drill: doors on free egress, held on a security override | `sc` "half two to three", "Fri 15 Nov"; `val:reeves_questions` "Same again tonight" |
| 02:47 | Encryption. Spoken as "quarter to three" or "two forty-seven" | `sc` "went dark at 02:47"; `bernie:route_human`; `doyle:stakes` |
| 02:58 | Major incident declared to region | `relay:start` "02:58 major" |
| about 03:00 | Registrar tells Doyle the risk per hour. Kim on the phone from three | `doyle:timeline` "risk per hour"; `kim` "since three" |
| just after 03:00 | Kim asks for an emergency consultant; SAFETYNET makes sure it is the player | `brief:the_job` "just after three" |
| 03:05 | Consultant booked in the visitor log on Kim's authority | `bernie:bernie_vouches` "five past three"; `sc` visitor log |
| 03:10 | Crisis Protocol Notice issued; ambulances diverted | `sc` "ISSUED 03:10"; `relay:start` |
| 03:15 | All override keys signed out to reception | `sc` "Signed out 03:15" |
| 03:20 | Reeves "on his post again" (Val's log) | `sc` Val's notebook |
| 04:00 | A man comes in looking for his wife; Bernie walks him round three wards | `bernie:ask_situation` |
| 04:10 | Player arrives at reception | `bernie:first_meeting` "Ten past four" |
| about 06:30 | Restore decision (inferred from the console: 07:00 with ½ hour more, 14:30 with 8 hours more) | `sc` "WARDS BACK ~" |
| 07:00 / 07:30 / 10:30 / 14:30 | Wards back: paid / Ghost's free keys / both key sets / offline keys | `sc` "WARDS BACK ~" |
| 08:00 | Board call to vote on paying | `sc` "BOARD VOTE 08:00"; `kim:first_meeting` |
| 14:47 | Generator fuel runs out (12 hours after 02:47; the ransom clock) | `sc` "Fuel runs out: 14:47" |
| two weeks later | Debrief at SAFETYNET headquarters | `closing:start` "Two weeks after" |

### Order of play and triggers

1. Briefing (HaX, Netherton), then reception. Sign in with Bernie.
2. Optional: Dr Kim countersigns the visitor badge. Ward visit, Sister Doyle.
3. Talking to Gary burns the cover: `cover_burned` is set in Gary's `open_professional` knot, and HaX texts "Someone inside the hospital rang security and pulled your booking." (`sc`). Val then challenges the player.
4. Cover restored by a lanyard shown to Val, Bernie's vouch, Kim's radio confirmation, or Val's own judgement (`val`). Val's office leads to the server room.
5. Backup server work (four VM flags). Flag 2 brings Ghost's first contact; the fourth is the code for Ghost's lockbox (code: see scenario).
6. Only if the player has neither paid nor used Ghost's keys (S2-9), five seconds after flag 4 Ghost strikes: Bed 2's pump is cut to a tenth of its dose and Ward 3's lights go (timer `bed2_hijack_arm`). The player has 180 s (`bed2_pump_window`; Ghost says "Three minutes."). See section 7.
7. Recovery Console: Ghost video-calls with the free-keys offer. Player picks a route (`backup_recovery_source`). The console will not confirm while the ward is mid-strike (`bed2_ward_busy`).
8. 60 s later the aftermath shows (`restore_aftermath`). Offline route only: Bed 4 distress, 100 s to critical, 45 s more to death (`bed4_slow_path_window`, `bed4_death_window`); then, if settled, Bed 2 declines 20 s after the Bed 4 window closes (`bed2_late_decline`).
9. Boardroom comms relay: send or withhold the evidence. Needs the full flag chain (`sc` header comment, "press relay refuses to authenticate without the full flag set"); the restore decision is †.
10. Reeves: his boardroom cover talk auto-opens only after the post log has been read (`inspected_asset_post`); otherwise the player talks to him. Confronted if named, otherwise he reveals himself at the relay and walks out. Debrief, credits.

## 3. Cast

Pronouns: "text" = shown in in-game text; "style" = only in voice style or comments.

| Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|
| Agent 0x00 / "Agent" (player) | SAFETYNET agent, cover "external security consultant" | none used | starts in reception | n/a | n/a |
| Agent HaX | SAFETYNET handler | she (style: comments only; never in dialogue) | HQ | briefing and debrief in person; phone text and chat during the mission | Aoede |
| Director Magnus Netherton | SAFETYNET director | he ("a tall man", text) | HQ, briefing only | in person | Charon |
| Agent 0x47 "Nightshade" | SAFETYNET hardware analyst | he (text: "He's still grinning") | HQ, debrief only, if asked about the cracker | on a screen | Enceladus |
| Ghost | Operator, Ransomware Incorporated (ENTROPY) | they/them (text: "calls themselves Ghost") | "two hundred miles away" | phone text, phone chat, one hooded video call; voice distorted | Iapetus |
| Dr Kim (Dr Sarah Kim; "Dr." also used) | CTO; asked for the consultant | she (text) | CTO office, north of the handover room | in person; by radio to Val | Achernar |
| Gary (Gary Whitlock) | IT systems administrator | he (text) | IT, east door off the handover room | in person | Charon |
| Bernie (Bernadette Nwosu) | Night reception coordinator | she (text) | reception desk | in person; by radio/phone to Val and control | Despina |
| Val (Val Okonkwo; "Officer Okonkwo") | Night security officer, badge SC-2208 | she (text) | main corridor, by her Security Office | in person | Leda |
| Sister Doyle (Aoife Doyle) | Ward sister, Ward 3 | she (text) | Bed 2 since quarter to three | in person; barks | Kore |
| Nurse Raval (Priya) | Staff nurse, Ward 3 | she (style) | patrols Ward 3 | in person; barks | Erinome |
| Mrs Hargreaves | Bed 2, on ECMO and noradrenaline | she (text) | Ward 3 | in person | Sulafat |
| Mr Pryce (T. Pryce) | Bed 4, ventilated, in his late sixties, retired bus engineer | he (text) | Ward 3 | in person, a few words at a time | Rasalgethi |
| Ms Chen | Bed 5, post-op, 71, retired teacher | she (text) | Ward 3 | in person | Autonoe |
| Graham Reeves | "Night security supervisor"; ENTROPY's inside man, badge SC-4471 | he (text) | Boardroom, by the comms relay and wall phone | in person | Enceladus |
| Ernesto Bautista | Night porter | he (text, HaX) | handover room | in person | Algieba |
| Hodan Warsame | Night domestic | she (text, HaX) | handover room | in person | Laomedeia |
| Narrator | Scene directions | n/a | n/a | n/a | Algenib |

Unseen: Mr Rahman (Bed 3, heparin pump); the Architect (coordinates ENTROPY's cells; no name known); the Board Chair; Derek Lawson (m01); Margaret Okafor and her husband (appointment card); Sandra in Estates; Maureen.

Years of service: Bernie eleven years on the desk, aged 61 (`closing:staff_outcomes`, spoken only if Bernie was knocked out). Doyle twenty years (`doyle:the_fear`). Mrs Hargreaves three weeks on the machine (`bed2` "Three weeks I've watched it").

## 4. What each character knows, and when

Cover = what the character believes the player is.

### Agent HaX
- Start: the attack is ENTROPY; the cell is Ransomware Incorporated, buying access from the Zero Day Syndicate; the operator "calls themselves Ghost" (`brief:q_ransomware`). Gary warned the board seven times. Ghost "probably had help from someone on the staff" (`brief:cover_line`).
- Knows the player's true identity; arranged the cover.
- Learns with the player: each evidence find. Does not name Reeves until the player does (`hax:badge_named_reeves`). After flag 2: the contact is unpaid, with a grievance, "No number yet" (`sc`). After flag 4: the badge number.
- Will not choose the route or the exposure for the player (`hax:hint_ransom_decision_choices` "I'm not going to answer that").
- Hints retire as the decision lands: the offline-keys and PIN-safe hints stop at `ransom_decision_made` (`hax:hint_pin_safe_choices` hands back to the hub once the keys are recovered or the decision is made; the "I need the offline backup keys" choice carries `not ransom_decision_made`), and the "Ghost just reached out to me" topic stops once flag 4 is in (`not flag_ghost_log_submitted`). A port 17 HaX text is also gated on `bed2_pump_isolated` being unset (R2 fix record; †, not found in the source). Round 2 (F1): the flag-4 mapping and the key-drive pickup mapping no longer carry text (they set the strike and key globals, so no condition could go on them). Three appended HaX mappings send it instead: flag 4 before the decision (badge, then "Take the key drive."), flag 4 after the decision (the badge only, no drive), and the key-drive pairing text on `ghost_key_material_obtained` before the decision only. After the decision HaX no longer sends a player after a drive or a pairing they do not need. Round 2 (F4/F2/F3): the opening-route, Gary and ProFTPD hints stop when their step is done (`dr_kim_met`/`cover_burned`/`flag_ssh_submitted`; `flag_proftpd_submitted`); a call left open in the server-room, encoding or PIN-safe hint goes back to the hub once the strike starts (`bed2_crisis_live`), unless the player opened that hint during the strike (`entered_menu_in_crisis`); after the player accepts Ghost's deal the ransom topic says the console takes "Ghost's keys or a payment" and "Is there a third option?" is not offered. After the player turns the offer down, that question gets "Ghost offered free keys and you turned them down. Go by what the console lists." (MI3, 23 Dec). Timed texts: all HaX texts are 25 words or fewer; the flag-2 device text arrives at 20 s; the boardroom pointer after a paid, free-keys or combined decision arrives at 70 s, after the relay's 60 s hold, so it is the last HaX text of that minute. Order after the decision, in seconds: Ghost's "received" text 12 (paid only), HaX route text 20 (the old HaX Ghost-keys text at 24 is retired), SC-4471 nudge 30 (badge known, Reeves not named; on the offline route it is held until the Bed 4 news has been heard, about 17 s after the Bed 4 outcome, after its text), Ghost's "I'd like a word" 36, HaX paid text 40, HaX Bay B text about 62 (paid or free keys, Sister Doyle unable to say it), boardroom pointer 70. HaX points at the boardroom once: a nudge or the pointer, never both. The pointer plays when the badge is unknown or Reeves is already named. When a nudge is owed, the Bed 4 texts drop their relay clause. Named between the decision (or the Bed 4 outcome) and the nudge: no boardroom text follows (the player is beside the relay, or HaX's reply says "He's still there"). The four Kim-advice texts (condition `debrief_played && !debrief_played`) are retired and never fire. The pointer carries `skipIfGlobal: relay_pointer_moot`: `relay_closed` is set when the press terminal's relay send or hold ends (`close_decision`), so a player who has already used the relay is not told to go there.
- Zero Day trail (ZDVM, 2026-12-07): the briefing says HaX suspects Zero Day and asks for proof ("Find me the proof"), whether or not the player asked "Who did this?" first. Proof is Ghost's invoice ZDS-2024-0847 ($55,000 flat, exploit $25,000, recon $15,000, target selection $10,000, deployment guide $5,000), in the same `/root/.ghost_ops/` folder as flags 2 and 4. It arrives as the reward of flag 2 (`lore_zds_invoice_found`, task `find_zds_invoice`, HaX text 5 s later). Both the Zero Day affiliate proposal in the boardroom (a 30% cut, a different model: reading it sets `zds_proposal_read`, one HaX pointer to the receipt on Ghost's server) and the invoice's flat fee are true: the syndicate takes the fee up front and the cut on the ransom. Dr Kim's safe holds only the WhiteHat sales letter (19 September; `whitehat_survey_found`, exported to m03). The press terminal needs flag 2 as well as flag 4, so the debrief's invoice line holds on every route. The vendor never shipped a clean build to the backup appliance. Bed 2's curtain is drawn at her death and stays after a reload. Flag 4 sits in Ghost's folder beside flag 2 (root only, encoded; it opens the ENTROPY Lockbox, not the drop-site). Hodan (night domestic) walks onto Ward 3 once with a bed pack after the first Bay B death on the paid, free-keys and combined routes (never offline-only), says "Bed pack for Bay B. Won't be long.", and leaves via the Ward Approach (`ward_approach`, the scenario's walkOut); the staff-room Hodan is then gone. If the relay's ambush does not start at once, a fallback starts it about 3 s later.
- Debrief: knows every outcome. Ghost's identity stays unknown ("No face, no voice print" `closing:q_ghost_identity`). Asked "What about ENTROPY's structure?", HaX says ENTROPY works in cells, each with its own leader, Ghost runs Ransomware Incorporated, and the cell leaders answer to The Architect; that is as far up as they can see (`closing:q_entropy_structure`). The "no name" beat stays on `q_architect`. The arrest beat stays on `insider_status`.
- R4 B1 (m2, m7, m8): Gary's cabinet permission (`gary_cabinet_permission`) closes `investigate_gary_office` by mapping; the scenario has `catchHint: false`, so a caught pick shows no toast. HaX drops the ransom-note text once the player has left the lobby (`left_lobby`, set by the first entry to the office corridor, the ward or the staff room). Her Val's-safe and drill texts wait for the player to be idle (20 s and 12 s). The two 30 s post-log nudges hold while Bed 4 is in crisis (`bed4_crisis_live`, set when the offline route opens the window, cleared by the `bed4_news_settled` timer 15 s after `bed4_window_closed`). One ghost_keys text on the keys route: "Ghost's keys are in. Ward monitoring back by half seven, and whatever they decrypt, Ghost can reach again." The PIN-safe hub choice goes once she has given the whole ladder (`pin_hint_plaque_given`); a repeat is "Same as before: the emergency store safe, four digits, and a number that means something to the hospital." `hax:cover_burned_who` answers once ("someone who knew you existed and that your booking was informal... knew the procedures"), with no insider recap.

- PX lift: on Val opening her office HaX texts her guess at the target ("My guess: someone didn't want you on that backup server. Find out what's on it."); the first insider evidence gets "That's filed with the rest. Ghost's files on the backup server should name the badge." The office text usually comes first in play order, after HaX's pulled-booking text, but the insider-evidence text can come first (the boardroom proposal, the lockbox); the texts read fine in either order; neither restates that there is an insider.
- After the restore decision HaX names the relay as the last step only once flag 4 is in. While Ghost's lockbox is shut (`flag_ghost_log_submitted` false, which also means no badge number), the pointer, the Bed 4 texts and the phone hub give Ghost's log and the lockbox first, then the relay, because the relay refuses until then.

### Ghost
- Start: knows the player is SAFETYNET and the cover is false ("You call yourself a security consultant, but I know SAFETYNET" `ghost:start`). Has listened on the network for six weeks. Knows the seven warnings, the board's Tuesday vote, the ward layout and names.
- Could not reach the offline keys (`sc` recovery_instructions: "I CANNOT REACH THEM FROM HERE"). Learns the player has them when they are taken (`sc` "Thirty minutes if they pay me").
- Learns from the player that the inside contact never used the cracker ("didn't already know" `ghost:on_cracker_taken`).
- Says someone on the staff is on their side: "Someone on the staff here is on my side, and they know who you are." (`ghost:act2_reveal`). Never names Reeves. Says why they point at the insider (S3-1): the drill "ran on a security override. Somebody signed for it", then "Whoever signed for it is no use to me now." (`ghost`, first contact).
- The deal is live only if Ghost's keys ran the restore (`ghost_keys_used`, S2 D1). Accepted and then paid, offline or combined: void, and Ghost says so ("You said yes to my keys, then paid me anyway..." on the paid text that opens `post_decision_contact`; `ghost:ransom_paid_response` does not repeat it. "There's no deal, and I owe you nothing." on the refused reply, or "...then took my drive out of the lockbox instead. There's no deal." on the combined route). Broken (keys used, evidence withheld): Ghost re-encrypts the pharmacy dispensing system, shown on the relay ("PHARMACY DISPENSING SERVER RE-ENCRYPTED") and then by text ("Your pharmacy is mine again. Paper till someone pays.", Ghost mapping on `ghost_deal_broken`, with `deliverWhileTalking` so the relay chat cannot hold it).
- Ward 3 strike (S2-9, S2-10): skipped only if the player paid or used Ghost's keys before flag 4 (the console opens at flag 3, the timer starts at flag 4). Accepting Ghost's deal does not skip it: the keys are not used until the console restore. In the usual order (flag 4, strike, then console) every route is struck. When the strike is skipped, the timer does not fire and, when flag 4 lands, Ghost texts why ("You read my log. Ward 3's pumps were next. You paid, so I'll leave them alone." / "You read my log. Ward 3's pumps were next. You took my keys, so they're safe from me.", Ghost mappings 24 and 25). When the strike fires after an accepted deal, Ghost says the keys are unused and Ward 3 is still theirs.
- Round 2: the strike line in their ransom demand is "You know what I did to one patient tonight." (they cannot know what the player watched). The first call and the reply after a threat each offer "[I've heard enough of this.]", which ends the call with their usual sign-off before the demand; the player can pick the device up again later. Before the keys-for-evidence choice they say the second price in three lines: send the board papers and Gary's warnings to the press and the other trusts from the relay, then "The keys are mine, so I keep a way back into your network." (`ghost:ghost_states_terms`); "My keys, my doors." stays as the later reminder, after "And you know the rest." A player who hangs up early never hears the £150,000 demand from Ghost: later calls go to the mid-mission or post-decision contact and do not replay it (HaX's decoded-note text, which is lobby-only and dropped once the player leaves the lobby, and the console carry the figure).
- On the paid route he says "Paid. The keys are already on their way. Their monitors will be back within the half hour." (`ghost` "Paid. The keys are already on their way").
- During the strike (`bed2_crisis_live`) any call, first, return or after the decision, plays one line, "You've less than three minutes and you rang me. Ward 3.", then "Off you go." and ends (`ghost:strike_call`). They do not play their estates talk or the menu until the strike is over.
- Learns the route from the console result. Speaks of Mrs Hargreaves's death only when her fate is settled (`ghost:ransom_refused_response`).
- On the refused-the-deal, paid, then sent route (`ghost_deal_refused` and `paid_ransom`), Ghost texts six seconds after the send: "You paid me, and you sent it out as well. I only needed one of those." The debrief says: "Ghost got both. The trusts got the warning. That was worth more." (R4 m4).

### Dr Kim
- Cover: believes the player is the consultant she asked for. "She doesn't know about SAFETYNET, and she doesn't need to" (`brief:the_job`). She never learns otherwise.
- Start: knows the entry point in outline, not the detail (`kim` "A known flaw in its file-transfer software"); the £85,000 figure, the £3.2 million scanner, the seven emails, that she deferred it; the board meets at eight and "they want to pay"; six of nine will vote to pay (`kim:explain_board_vote`). Knows she cannot help with the server room ("The server room I can't help with at all.") and that it takes Gary's card ("That's Gary's card, not mine."); the route is Gary (`kim` "Your route is Gary."). Knows the offline keys are in a keypad safe in the Ward 3 emergency store; says she does not know its code ("I never did" `kim:escrow_safe`).
- Refuses the boardroom code: "Security asked me to keep that room shut tonight" (`kim:boardroom_code`). It is in her desk diary (code: see scenario).
- Did not approve any drill: "Not a fire drill I approved. Drills go through Security. Ask Val Okonkwo who signed for it." (`kim:fire_drill`; it sends the player to Val and no longer counts as insider evidence).
- Before the decision she does NOT know: who the insider is; that the board chair has written to Legal about Gary (learns only if the player tells her, `kim:board_coverup`); that the player holds the offline keys (learns only if shown, `kim:hand_keys`); who rang control ("it wasn't this office" `kim:cover_reaction`, after `cover_burned`).
- Learns Reeves's name only after `insider_identified` and only if the player tells her (`kim:hub`). She does not go to him herself.
- Once `ransom_decision_made` is set her decision conversation cannot be re-entered: a call left open on it, or the "I'll answer properly now" choice, goes back to the hub (`kim:ransom_decision_input`).
- After the decision (`ransom_decision_made`): her "Whatever happens on this vote" becomes "Whatever the board decided", and her reply to "go and tell Gary" becomes "I'll ring him now. He should hear it from me before the paperwork reaches him." (round 2, E64; the before-decision lines are unchanged). Her reply to "Graham Reeves let the attackers in" is "Then I'll tell the board myself, before they hear it from anyone else" when Reeves has been named to his face (`insider_confronted`). Knows which route ran ("It's paid", "Free keys, from the people who locked us out", "nobody was paid" `kim:first_meeting`/`kim:hub`).
- Never knows: SAFETYNET, Ghost's offer terms, the Ward 3 pump strike (no line in her file).

### Gary Whitlock
- Cover: takes the player as the consultant. After his own conversation he knows "So somebody picked up a phone and said words" (`gary:the_lanyard`). Does not know who: "whoever made that phone call, I'd like to know who" (`gary:lanyard_given`).
- Start: the vulnerability, the seven warnings and dates, the costs and the 7 to 2 vote, that the server room reader is isolated, where his passwords are written (code: see scenario).
- Does not know: the insider (points to Val's notebook, `gary` "She's had somebody in her notebook for weeks", only until Val has named Reeves to the player: global `val_named_reeves`, set by `val:discuss_reeves`; after that Gary adds no pointer, and HaX's "Ask Val who's been on nights" becomes "Val's named a man on nights who's on nobody's rota.", or "The night rota's in the security office." if Val is knocked out); the board's plan to sack him, until the player tells him (`gary:tell_him_about_board`); the port 17 lead ("Nobody logged that lead" `gary:gary_news`, after the cabinet bark "Who put that in my cabinet?", only after `ghost_clinical_cut` and having given the card).
- Cabinet (S3-2): the "who are you" follow-up after the player picks his cabinet is a one-off (local `gary_cabinet_followup_done`, set on every catch reply); later talks open "You've had a go at my cabinet. The seven warnings are in there, in writing." and the cabinet offer is not repeated. The cost quiz (before the card) is asked only once the cabinet is open (global `gary_cabinet_opened`, set on `item_unlocked` for `it_filing_cabinet`); until then the card is handed over without it. The quiz retorts name what the wrong figure was ("That's the ransom figure.", "That's the scanner they bought instead of the backup.").
- Accused of letting the attackers in: he goes defensive (`gary_defensive`), says "Get out." and the chat closes; no fight. The accuse option retires (local `gary_accused`); his password and pass are still reachable through the defensive hub.
- After the decision: knows the route ("I heard they paid" / "my offline keys and nobody was paid" / "keys the attackers handed over").
- Knows of Kim's signed statement only after `kim_statement_given`.

### Bernie Nwosu
- Cover: signed the player in herself against the 03:05 booking. Knows someone struck the entry through ("Nobody amends this book but me" `bernie:the_struck_entry`); she was away about five minutes (`bernie` "Five minutes, maybe").
- After `cover_burned`: knows control was told no consultant was booked, but not where the call came from; knows four internal phones still work, three on her desk and one in the boardroom (`bernie:which_extension`).
- Knows the boardroom man never signs in and that she had never seen him before July. Does not know he is the insider until `insider_identified`; then recalls him walking two men in high-vis through the lobby ("they're with me" `bernie:reeves_confirmed`).
- Knows the offline keys are in the Ward 3 store safe. Holds the override keys.
- Never knows SAFETYNET ("no idea who you were" `closing:q_the_phone_call`).

### Val Okonkwo
- Cover: accepts the consultant claim at first (`val:claim_consultant` "Consultant. Right."). After `cover_burned`: "Control have just been on. There's no external consultant booked" (`val:cover_challenge_speech`). Does not know who rang: "Control won't say" (`val:kim_backs_you`, `val:bernie_backs_you`).
- Start: has logged Reeves for weeks; he is on no rota she has seen; she raised it twice and was told "crisis protocol". Knows the drill six weeks ago at half two and the two men in high-vis. Mentions tonight's drill (S3-4): "Same again tonight from half two. Same override, and it wasn't mine. The screens went in the middle of it." Her notebook backs it with a 02:30 entry: "Drill again. Security override, not mine. Doors free till 03:00." Knows Gary has been warning since May.
- Has no code for the supervisor's wall safe (`val` "Nobody's given me the code").
- Did not open the doors herself: the panel said fire and the doors let go (`val:accuse_val_push`, "That's in my notebook"). Learns the backup server findings and that Reeves let them in only if the player reports back (`val:report_back`, `val:reeves_vindicated`).
- R4 m6: after the strike, the cover repair and the backdoor, if the player said "Deal." to reporting back (`val_report_promised`) and has not reported (on the strike route, and on the paid and free-keys routes where the strike never happens) (and is not knocked out), she says "You said you'd tell me. Go on." on the player's next pass of the office corridor (a bark, once). `tell_val_findings` is optional and has `endingCheck: false`, so the ending warning no longer lists it.

### Sister Doyle
- Cover: none at first beyond what the player says. After `cover_burned` she has been asked by security and lied for the player: "I said I'd seen nobody" (`doyle:burned_entry`).
- Start: every patient's state; monitoring died at quarter to three; the registrar's risk per hour; Bay B has two who were critical before; fuel lasts to the afternoon. Knows IT keep a safe in the emergency store ("Gary said whatever's in it is the way back" `doyle:timeline`) and where its code comes from (code: see scenario; told only on the empathy route, else she points to Estates' snag list).
- During the strike she does not know why Bed 2 is dropping ("I can't see why" `sc`) until the pump is isolated or found; then "a tenth of her dose".
- Her topics close as the story moves on: "How long can you keep this up?" needs no decision yet (`doyle:timeline`); "I've got the offline keys" needs no decision and Mrs Hargreaves alive (`doyle:good_news`); "How are you managing without the systems?" is gone once the wards are recovering or Mrs Hargreaves has died (`doyle:manual_work`).
- Her Bay B death barks ("Too late for one of the two in Bay B. She died with her family beside her.") wait while Bed 2 is in crisis (`bed2_ward_busy`); the ward-entry catch-ups say them on the player's next visit. On the combined route the "ward recovering" barks do not fire for Doyle, Mrs Hargreaves or Ms Chen (`backup_recovery_source` is `combined_recovery`).
- Learns the offline keys exist only from the player (`doyle:good_news`). She quotes no restore time after the decision; on the offline and combined routes she barks "Bay B's calling families in." (`sc`).
- Never knows Ghost, ENTROPY or SAFETYNET by name.
- R4 m5: Doyle's tour adds "Two in Bay B were critical before any of this." (`doyle:ward_tour`).

### Nurse Raval
- Knows the obs routine and that Sister has not left Bed 2 since quarter to three (`raval` "Sister hasn't left Bed 2 since quarter to three"). Reacts to Bed 4 and Bed 2 events as they fire. No knowledge of the attacker or the cover.
- Once Mr Pryce is bagged she stays on his bag. She is sent back to Bed 4 whenever the ward is entered while the bag is on (`sc` Raval mappings on `bed4_manually_stabilised` and `room_entered:hospital_ward`, tile 4,8). Her lines: "I've got Mr Pryce. I'm breathing for him, so I'm going nowhere. You get on." (or "Mrs Hargreaves has died. I'm breathing for Mr Pryce and I'm not letting go of him." if Bed 2 has died). They come before her Bed 2 and route lines (`raval:start`).
- After the decision (`raval:after_decision`, only when the wards are recovering or Mr Pryce has died). In order: both dead, "Mr Pryce has died, and Mrs Hargreaves after him. I can't talk about it and do my round."; Mr Pryce dead, "Mr Pryce has died. I couldn't hold him on my own. I've the rest still to check."; Bed 2 arrested and revived, "We got Mrs Hargreaves back. Her pump cut its own dose, so I'm checking pumps by hand as well now." (once, `said_bed2_strike`); revived without an arrest, "Mrs Hargreaves is steady again. ..." (once); then the route line, "Screens are coming back a bed at a time. I'm checking each one by hand till they all are." on paid and free keys, "Four more hours on paper, they're saying. Obs by hand every fifteen minutes till then." on combined. Before the decision she gives the same two Bed 2 lines once, then "If it's the computers you're here for, get on with it."
- Offline-only route: `after_decision` is not used unless Mr Pryce has died; otherwise she is on his bag or keeps the pre-decision lines.

### Patients
- Mrs Hargreaves: knows her screen is down until the screens come back ("Sister says it's down"). She knows it is back only on the paid and free-keys routes: "...there's me screen. There it is." (`bed2:first_words`, `bed2:hub`); on the combined and offline routes the screens stay dark and she keeps the dark-screen lines. Saved at the bed or by Doyle: "Better now, love. Whatever you did." Feels the pump change as dizziness. No knowledge of the cause.
- Mr Pryce: takes the player as "Fixing it." Knows the nurse comes every fifteen minutes (`bed4:start`). After the decision he knows his screen: paid and free keys, the monitor is lit and "...screen's back. Good." ("That nurse... can sit down now."); combined, "Four hours... right."; offline, the screen stays dark ("...still here."). Bagged, he cannot speak (narration only, he lifts two fingers; the "...ta." at the save is his last word). During the strike he says only "...not me. Bed 2. Go."
- Ms Chen: takes the player as "the one they've brought in about the computers". Her remarks after the decision are said once each (`bed5:hub`, `said_*` flags): both curtains drawn, Mrs Hargreaves dead, Mr Pryce dead, Mrs Hargreaves brought back after an arrest ("Please finish this quickly."), or caught in time ("I have never seen Sister move that fast.", or "Thank goodness somebody got there." if Doyle is knocked out), then the route line ("The screens are back. I can stop watching the others for the nurses now." on paid and free keys, "Four more hours on paper" on combined, "eight more hours" on offline). Her Bed 2 arrest line is reachable after a decision. Once everything has been said she gives only the two choices. After `cover_burned`: saw a man in a dark suit go towards reception shortly before security started asking, and come back five minutes later (`bed5:hub`).
- R4 m5: when Mr Pryce has died, the next entry to the ward opens a one-line narrator conversation with no portrait (`Narrator[none]`), "Someone has drawn the curtain round Mr Pryce's bed." (`bed4:curtain_drawn`; no pointer). Interacting with his bed afterwards says "Someone has drawn the curtain." There is no curtain prop at Bed 4 (the only curtain object is Bed 2's, its sprite is fitted to that bed).

### Graham Reeves
- Cover: knows the player is the responder and made the call that burned them: "I rang control from that phone" (`asset:confrontation_the_call`). In cover he says "You'll be the consultant Dr Kim brought in" before the burn and "some confusion about your booking" after it (`asset:cover_friendly`).
- Knows everything about his own part: the drill window, walking two men through the lobby, the phone call (`asset` "A fire drill six weeks ago that facilities never called." and "I rang control from that phone and told them there was no consultant booked."; `bernie:reeves_confirmed` "He walked two men in high-vis through this lobby"). Motive as stated: he stood outside the boardroom while Gary's requests were "noted". Unpaid, grievance-motivated (`sc`).
- Voices his grievance in the press-terminal ambush: "On nights since July. Overtime nobody paid, on a post the rota doesn't even give a name." (R4 m3, `asset:press_terminal_ambush`).
- Knows Bernie vouched only if `bernie_vouched`. Admits the method was his only if `insider_method_confirmed`.
- Lies in cover: "Doors are Officer Okonkwo's department".

### Ernesto Bautista and Hodan Warsame
- Know nothing of the operation. After the burn exchange plays, both know security wanted "some visitor"; after the cleared exchange, that it was called off (`hodan` "Called off"; `ernesto` "Stood down now").
- Hodan (after `cover_burned`, before `insider_identified`): saw "A man in a suit" on the boardroom wall phone, then the radio started about a visitor (`hodan:hub`).

### Netherton and Nightshade
- Netherton: briefing only; knows the mission. Nightshade: debrief only; knows the cracker's firmware was built to be handed out (`closing` "built to be handed out").

## 5. World facts

### Places
| Fact | Pointer |
|---|---|
| Hospital: St. Catherine's Regional Medical Centre ("St. Catherine's Regional") | `sc` scenario_brief |
| Route in: reception, ward approach, Ward 3, ward link, main corridor, Night Handover room | `sc` corridor directory sign; `bernie:offer_key` |
| Off the handover room: IT east (override key), CTO office north, Boardroom west (keypad) | `sc` corridor directory sign |
| Security Office at the west end of the main corridor; the server room is reached only through it | `sc` "west end of the main corridor" |
| Server room reader is on a standalone controller and still works; no new cards can be issued; Gary's card is the only one | `sc` Crisis Protocol Notice; `kim:access_because` "That's Gary's card, not mine." |
| Emergency store at the far end of Ward 3 holds the keypad safe with the offline keys. Taking them puts a tray item in the inventory (the console still reads `offline_keys_recovered`) | `kim:escrow_lead_in`; `doyle:timeline`; `sc` safe contents `offline_backup_encryption_keys` |
| Boardroom holds the emergency comms relay and the fourth working internal phone | `bernie:which_extension` |
| Founding plaque by the main doors in reception; "over thirty-five years" (the year is a code: see scenario) | `sc` "over thirty-five years" |
| Ward 3 is Critical Care. "Six beds in this bay. Two more bays down the corridor." Bay B is one of them | `doyle:ward_tour` |
| Ghost's lead sits on port 17 of the comms cabinet in IT; it is not in Gary's log. While Doyle is still checking pumps by hand, and the player has not yet pointed her at Bed 2, HaX texts "Doyle's checking pumps by hand. She won't reach Bed 2 for a while." (it does not name the pump or the lead, and it does not repeat the earlier Bed 2 pointer). Pulling the lead in front of Gary sets `gary_barked_port17`; his `gary_news` line still plays once after it | `sc`; `gary:gary_news` |

### Beds
| Bed | Patient | Machine | Pointer |
|---|---|---|---|
| 2 | Mrs Hargreaves | ECMO; noradrenaline pump. If it alarms unattended "she has about four minutes" | `doyle:ward_tour` |
| 3 | Mr A. Rahman | heparin pump (the decoy during the strike) | `sc` |
| 4 | Mr Pryce, 67 | ventilator, own battery | `doyle:ward_tour` "sixty-seven" |
| 5 | Ms Chen, 71 | post-op | `doyle:ward_tour` "Seventy-one" |
| Bay B | two unnamed patients, "critical since before 02:47" | monitors come back last | `sc` "2 critical since before" |
| Renal | 12 on dialysis, paper obs | | `sc` |

### Numbers
| Number | Meaning | Pointer |
|---|---|---|
| 47 | patients on life support, on generators | `brief:start`; `sc` scenario_brief |
| 23 / 12 / 12 | ventilators / ECMO / dialysis | `sc` "Ventilators: 23 / ECMO (heart-lung support): 12 / Dialysis: 12" |
| 6 | beds in Doyle's bay; patients on Raval's round | `doyle:ward_tour`; `raval:start` |
| every 15 minutes | manual obs | `doyle:stakes`; `raval:start`; `bed4:start` |
| "Twenty minutes" | gap between the screen flagging "at ten past" and Raval seeing it "at half past". Not the obs interval | `doyle:the_fear` |
| 0.3% per hour | statistical fatality risk | cut from the ops board and the status report (round 2, C3): the console's expected deaths are the only figures the player is shown |
| £150,000 | ransom, in Bitcoin | `sc` credits; `gary:gary_news` |
| £85,000 | backup server replacement, deferred | `gary:discuss_warnings`; `kim` |
| £3.2 million | the scanner (called an MRI in documents) | `gary:discuss_warnings` |
| 7 to 2 | board vote on the budget (Tuesday) | `gary:discuss_warnings` |
| 6 of 9 | board members Kim expects to vote to pay | `kim:explain_board_vote` |
| 7 | Gary's warnings, 17 May to 8 November | `gary` |
| 6 weeks | first drill to tonight; Ghost's listening post | `sc` "Fri 4 Oct" |
| 8 h / 4 h / 1 h / ½ h | more time on paper: offline keys / both key sets / Ghost's free keys / paid | `sc` "WARDS BACK ~" |
| 180 s | Ghost's pump window ("Three minutes.") | `sc` "Three minutes." |
| a tenth | what Ghost cut Bed 2's dose to | `sc` "tenth of her dose" |
| 43 trusts, 14 press contacts | the relay's send list | `relay:start` |
| 214 / 147 / 146 | hospitals scanned / with something critical unpatched / left on Ghost's list | `ghost:ghost_final_statement`; `closing`; 146 in `sc` |
| 31 | hospitals Ghost says paid before this one | `ghost:act2_reveal` |
| 14 months | Ghost's operation | `ghost:ghost_states_terms`; `closing:q_ghost_identity` |
| 1 to 2 / 3 to 5 | Ghost's projected deaths, fast / slow recovery | `sc` "1 to 2 fatalities" |
| 6 | ENTROPY cells remaining (credits) | `sc` "Six cells remain" |
| 3 | ways back in found after the free-keys route | `closing:ghost_keys_outcomes` |
| £26,000 | Gary's help-desk salary if fired quietly | `closing:npc_outcomes_quiet` |

### Organisations
SAFETYNET (the player's agency). ENTROPY (network of cells). Ransomware Incorporated (Ghost's cell). Zero Day Syndicate (sold the target list and exploit; m03's target, "Operation Cyber Arsenal"). Social Fabric (Derek Lawson's m01 cell). CryptoSecure (financial front, lore). "Control" (the external security control room). Estates (snag list; "item nineteen" is the store safe). Royal Northern (trust that offers Gary a job).

## 6. Outcomes

### Recovery route

| Route (`backup_recovery_source`) | Wards back | Paid | Deaths | Who | Stated in |
|---|---|---|---|---|---|
| `ransom_payment` | ~07:00 | £150,000 to Ghost, not recoverable | 1 | one of Bay B's two, unnamed, "she" | console "Expected deaths: 1"; `sc` credits "PATIENT DEATHS: 1"; `closing:ransom_paid_outcomes` "One patient in Bay B", "Forty-six didn't"; Doyle bark "Too late for one of the two in Bay B"; ward-entry catch-up (paid and free keys, one clip) "We lost one in Bay B. I couldn't get there. Her family's in there with her."; `relay:ward_status` (paid and free keys: "Bay B: 1 died before monitoring returned, family present · 1 stable on returned monitoring"; combined: "Bay B: 1 died, 1 not expected to recover, family present", also on the Ward 3 ops board) |
| `ghost_keys` (needs `ghost_deal_accepted`; Ward 3 struck unless paid or keys used before flag 4) | ~07:30 | nothing; evidence promised to Ghost | 1 | same Bay B patient | console; credits; `closing:ghost_keys_outcomes` "One patient in Bay B died in the night" |
| `combined_recovery` (offline keys + Ghost's key drive from the lockbox) | ~10:30 | nothing | 2 | both Bay B patients | console "Expected deaths: 2"; relay ward status "1 died, 1 not expected to recover" (one has died by the time the relay opens, the other is not expected to recover); credits "PATIENT DEATHS: 2"; `closing:combined_recovery_outcomes` "Two died" |
| `offline_keys_only` | ~14:30 | nothing | 3, 4 or 5 | Bay B's two + one Renal patient (dialysis failed on paper obs); + Mr Pryce unless bagged; + Mrs Hargreaves if settled | console "3 to 5" ("4 to 5" once Bed 2 has arrested); credits four variants; `closing:manual_recovery_outcomes`; `closing` function `slow_deaths` |

- The Bay B death is never Mrs Hargreaves. Bed 2 is in Doyle's bay, not Bay B.
- Mrs Hargreaves dies only on the offline route, and only if she had arrested before the decision and the console showed the warning (`bed2_arrest_known_at_decision and bed2_warning_seen and not ward_recovering`). An arrest on any other route: "They got her back, and Mrs Hargreaves survived the arrest" (`closing:ward3_pump`). Death lines: Doyle bark "Mrs Hargreaves has died"; `doyle:hub` "Mrs Hargreaves is gone"; relay "Ward 3 Bed 2: died" or "failing on paper obs, not expected to recover"; `ghost:ransom_refused_response`.
- Mr Pryce dies only on the offline route if nobody bags him inside the window. Saved: "It would have been four" / "five" (`closing`). Unsaved (`not bed4_manually_stabilised`): the offline debrief names Bed 4, even if `patient_bed4_deceased` has not yet been set by the 145 s timer. Fast routes do not start that window, so the debrief does not name him there.
- Aftermath: a paid route funds Ghost; the free-keys route leaves Ghost a foothold. Paid: money followed six hours to a swap service; "funded for their next two or three operations". Free keys: "Ghost is still in that network". Offline or combined: ENTROPY gets nothing.
- Kim after a paid route: "It's paid. I'll tell the board it was my decision." If the player told her to refuse and then paid from the console: "It's paid. You told me to refuse, and I held the board to it until you paid from the console. I'll still tell them it was my decision." (R3 n1; no "on your word" on that route). Debrief: "Dr Kim paid, on your word." If the player advised her to refuse, then paid from the console: "You told Dr Kim not to pay, then paid from the console." (`closing:ransom_paid_outcomes`; advising her implies they met).
- Ghost's paid text: plain pay "£150,000 received. Thank you. It pays for the next hospital's wards to go dark, and the one after."; accepted the deal then paid "£150,000 received. You said yes to my keys, then paid me anyway. Keep your evidence. Everyone will remember the payment instead." (`sc` Ghost `paid_ransom` mappings). `ghost:ransom_paid_response` does not repeat that admission.

### Exposure (comms relay) crossed with Gary's protection

| | `exposed_hospital` true | false |
|---|---|---|
| Hospital | Story ran within the hour; years of legal proceedings. 43 trusts warned; six pulled the same unit that day | Board privately commits to an overhaul; server replaced, "approved in one meeting"; 43 trusts given no cause |
| Dr Kim | "resigned under pressure", select committee, now consulting | "kept her position. Private reprimand" |
| Gary, `gary_protected` | vindicated; offer from Royal Northern | "they've offered him Director of Cyber Security, with full budget authority" (offered, not yet in post: the debrief is two weeks on) |
| Gary, not protected | fired within 48 hours, rehired after backlash, "the trust wants him back as Director of Cyber Security" (offered; title aligned 6 Dec) | fired quietly, blacklisted, "applied for help desk work at a further education college", £26,000 a year |
| Ghost's deal | keys used and evidence sent: Ghost "got what they wanted"; accepted, not paid, another route: "The deal never ran, and Ghost got nothing from you"; accepted then paid: "You took Ghost's offer, then paid them anyway. Ghost got the money and the example."; refused: "The story ran on your terms, not theirs" (`closing`) | keys used and evidence withheld (broken): "You broke the deal, and Ghost answered at once. The pharmacy system went dark again."; accepted, not paid, never used the keys: "No deal ran, so there was nothing to break"; accepted then paid: "You took Ghost's offer, then paid them anyway. Ghost got the money."; refused, not paid: "Ghost didn't get their example."; refused then paid: "You said no, then paid them. You kept it internal, but Ghost still got the money." (endings, 23 Dec); `closing:final_reflection` "broke your word to Ghost" only on the broken route |

All in `closing:npc_outcomes_exposed` / `npc_outcomes_quiet` / `hospital_status` and `sc` credits.

### Reeves (`reeves_fate`, set in the debrief)

| Condition | Fate | Credits |
|---|---|---|
| `night_security_supervisor_ko` (checked first; hostile won, or knocked out after a quiet arrest) | "ko"; after an arrest the debrief says "You'd already arrested him. We have him in custody." in place of "we'll learn less than an arrest would have given us" | "Neutralised" |
| `insider_asset_arrested` (stance quiet, public or handover; hostile no longer sets it) | arrested (credits only if not also KO) | "Identified and detained" |
| Hostile and the player is knocked out by him (`insider_asset_escaped` set by HaX mapping 136; his mappings 2 and 4 hide him) | "escaped": he put the player down and walked out | "Walked out of the boardroom; no trace" |
| `insider_identified` only | "flagged": picked up by SAFETYNET | "Named by the agent" |
| not named: reveals himself at the relay and walks out | "escaped" | "Walked out of the boardroom; no trace" |
| `accused_wrong_suspect` | "missed" | "WRONG SUSPECT" |
| nothing found | "unnoticed": "Still on staff" | none |

### Others
- Bernie vouched: the trust has "opened a disciplinary"; HaX has written to them (`closing:staff_thanks`).
- Val: her night log is "the spine of the case against Reeves" if he was identified. Knocked out: concussion, four days off.
- Each KO or assault has a credits line and a debrief line (`closing:staff_outcomes`). Sister Doyle knocked out: "Her bay pulled through. You were not owed that." plays only when her bay came through (`not bed2_arrested` and the wards recovering or Mr Pryce bagged); after a Bed 2 arrest or Mr Pryce's death she stops at "the nurse in charge on the floor", because the game does not record whether Doyle was hit before or after the harm (24 Dec). Dr Kim advised to pay, not paid: "She was ready to go into that boardroom and argue for a cheque." The restore decision (about 06:30) comes before the 08:00 vote on every route, so she never argued for one.
- `closing:q_the_phone_call` (not confronted): cover restored, "you spent the rest of the night earning people's trust back"; never restored, "the building stopped taking you at your word" (endings, 23 Dec).
- Always: "GHOST: At large", "ENTROPY: Still operational. Six cells remain."

### Debrief claims (PX lift)

Owner is the knot and line in `ink/m02_closing_debrief.ink` (lines at build/mi3-m02-px-lift slice 2). Fixtures are in `scripts/ink_runtime_check/m02_routes/`.

| Family | Owner (knot:line) | Cells where it plays | What it must say | Covered by |
|---|---|---|---|---|
| (a) How and when the wards came back | `ransom_paid_outcomes`:219; `ghost_keys_outcomes`:245; `combined_recovery_outcomes`:260; `manual_recovery_outcomes`:272; `final_reflection`:909 ("still not sure") | paid; free keys; combined; offline | paid and free keys: inside the hour; combined: four hours; offline: eight hours. One route's timing only | paid r22, r22b, r96, r106, r107; free keys r100, r110; combined r101, r108; offline r9c, r102-r105 |
| (b) Ghost's continued access | `ghost_keys_outcomes`:252; `final_reflection`:966 (keys used, promise broken); `entropy_funding_discussion`:339 | free keys | "still in that network" on the free-keys route only, and nothing that says otherwise | r100, r110; absent: r101-r108. Open finding 1 (PX_LIFT_BUILD.md) |
| (c) Reeves's end, and whether the player heard it from him | `insider_status`:359 and its five outcome knots; `q_the_phone_call`:550 | arrested (quiet, handover, public published or not); knocked out; flagged; escaped (fight lost, ambush, unheard) | a player who confronted him, or was ambushed, is never told it as news (one exception: the kept `q_the_phone_call`:565 line, "That was Reeves. One phone call...", plays for a confronted player who raises the call) | quiet r101 (r48b then KO); handover r50, r100, r110; public published r108, unpublished r107; KO identified r48, r48b, not identified r105; flagged r104; fight lost r49; ambush r49b, r102, r103, r106; unheard r48 noq, r109. Open findings 2 and 3 |
| (d) Kim's vote and the player's advice | `ransom_paid_outcomes`:219 ("on your word":226); `final_reflection`:909 | advice Pay, Refuse, Time or none, crossed with paid or not | "on your word" only after Pay advice and a paid route; each advice line matches what the player told her | paid: none r22, Refuse r22b, r106, Pay r107, Time r96; unpaid: Pay r102, Refuse r21, r104, r105, Time r103, r108 |
| (e) Gary against exposure and protection | `npc_outcomes_exposed`:776; `npc_outcomes_quiet`:799 | exposed/quiet x protected/not | the four outcomes in the table above, one only | exposed protected r100, exposed unprotected r38, r103; quiet protected r101, quiet unprotected r35, r36 |
| (f) ENTROPY training and Derek (`derek_link_made`) | stance choice `ward3_pump`:193; `q_entropy_link`:598; `final_reflection`:913 | player made the link; player asks in the hub | after the player's link, no second Derek choice and no "Somebody taught both of them"; HaX credits the player | link made r100; hub question r1-r7 (carry-over) |
| (g) Deaths, matching the credits | `ransom_paid_outcomes`, `ghost_keys_outcomes`, `combined_recovery_outcomes`, `manual_recovery_outcomes`; credits "PATIENT DEATHS" | 1 paid or free keys; 2 combined; 3, 4, 5 offline | the credits' count and names | 1: r100 (free keys), r106 (paid); 2: r101, r108; 3: r102; 4: r9c, r104 (Mrs Hargreaves), r105 (Mr Pryce struck); 5: r103 |
| (h) Ghost's deal kept, broken or void | `hospital_exposed_path`:675; `hospital_quiet_path`:722; `final_reflection`:909 | accepted or refused x keys used x paid x exposed | what was done with the offer, once; "broke your word" only when broken | kept r46b, r100; accepted unused r46c, r47b, r49 noq; accepted then paid r46, r107; broken r47, r110; refused exposed r104, paid r106; refused quiet r102 |

`insider_unnoticed` and `insider_missed_wrong` have no new fixture: the press terminal ends the mission only for an identified, confronted or knocked-out Reeves, and otherwise runs the ambush, so those two knots look unreachable.

## 7. Choices and consequences

| Choice | Sets | Read later by |
|---|---|---|
| Restore route at the Recovery Console | `backup_recovery_source`; then `paid_ransom`, `ward_recovering` (paid, combined, free keys), `ghost_keys_used`, `slow_path_window_open` (offline), `ransom_decision_made` (`sc` HaX mappings) | Kim, Gary, Doyle barks, Ghost texts, relay ward status, ops board, debrief, credits |
| Ghost's offer: accept, refuse, think | `ghost_deal_accepted` / `ghost_deal_refused` (`ghost:act3_accept`, `act3_deal_refused`) | unlocks the free-keys route; the relay confirm text reads `ghost_keys_used`; `closing:hospital_status`, `final_reflection` |
| Strike: pull Bed 2's lead (right pump) | `bed2_pump_isolated`, then `bed2_saved_at_bed` after 8 s (`bed2_reset_by_hand`) | Doyle, HaX, Ghost ("I'm still in the ward network"), debrief, credits "found and isolated" |
| Strike: pull Bed 3's lead (wrong pump) | `bed3_pump_isolated`; Doyle tied up 45 s (`bed3_alarm_silenced`) | Doyle and Raval barks |
| Strike: pull the port 17 lead in IT | `ghost_clinical_cut`; ward finds the pump by hand in 60 s: `bed2_found_by_doyle` | lights return; Ghost "You cut my lead"; Gary; debrief; credits "cut at the source" |
| Strike: do nothing for 180 s | `bed2_arrested`, then `bed2_back` after 15 s (`bed2_revive`) | console warning ("4 to 5"); `bed2_arrest_known_at_decision`; debrief; credits |
| Bag Mr Pryce (offline route) | `bed4_manually_stabilised` (`bed4`, `raval`) | Ms Chen, HaX, relay, debrief count, credits |
| Advice to Kim on the vote | `advised_board_pay` / `_refuse` / `_time` (`kim:ransom_decision_input`) | `closing:final_reflection` (advised refuse, paid: "Dr Kim spent trust she couldn't spare, and the board knows it."; advised refuse, Ghost's keys used: "Dr Kim held the board off as you asked. Nobody paid, but the keys you brought her were Ghost's."; advised refuse, neither: "You kept your word to Kim"); paid-route debrief: refuse "You told Dr Kim not to pay, then paid from the console", pay "Dr Kim paid, on your word", time "Dr Kim bought you time, and you paid before she could use it", otherwise "Dr Kim paid on your call from the console" |
| Protect Gary (seven emails on record, Kim's statement, or promise after the board email) | `gary_protected`; `kim_statement_given` (`gary`, `kim`) | debrief and credits Gary outcome; Reeves's arrest line |
| Send or withhold the evidence | `exposed_hospital` (`relay:do_upload` / `do_stay_quiet`; after it, `sent_awaiting_close` offers Close the relay or "Step away. I've more to do first.", and the locked-aftermath line says the screen does not refresh: step away, wait a minute, reopen) | debrief hospital, Kim and Gary outcomes; credits |
| Name Reeves (to HaX with the post log, or to his face) | `insider_identified` | Kim, Bernie, Val, relay close, debrief |
| Reeves stance | `reeves_stance` quiet / public / handover / hostile; `insider_asset_exposed` on public (`asset`; "You go public" is offered only while `relay_decision_sent` and `exposed_hospital` are false, since the relay cannot change afterwards; the stance radios SAFETYNET to collect him) | debrief; relay confirm and send list name him if exposed |
| Accuse Gary, Kim or Val | `accused_wrong_suspect`; Nobody turns hostile: Gary goes defensive, Kim answers business only (`kim_cold`), Val refuses (`accused_wrong_suspect` on all three) | debrief "missed"; credits |
| Bernie: honesty at the desk | `bernie_trusts_player`; key given or `bernie_key_withheld` | whether she will vouch after the burn |
| Cover repair route | `cover_restored`; `bernie_vouched`, `val_vouched`, `val_opened_office` (`val`, `bernie`) | credits; `closing:staff_thanks`; Reeves |
| Violence against staff or patients | `*_ko`, `attacked_guard`, `patient_assaulted`, `night_staff_attacked` | HaX texts, debrief, credits; a KO'd Pryce cannot call out |
| Debrief stance on Ghost's arithmetic | `player_cold` / `player_shaken` | `closing:final_reflection` |
| m01 carry-over | `m01_final_choice`, `found_casualty_projections`, `player_launched_attack`, `launch_timed_out` (checked before `player_launched_attack`: a timeout is not the player's doing), `m01_completed` | `brief` Derek callback; `closing:q_entropy_link`; the Derek comparison in `closing`'s stance choice (needs `m01_completed`) |

## 8. Story-state globals

Only those that stand for a story fact. Setter first.

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| `cover_burned` | Reeves's call has pulled the booking | Gary's `open_professional` knot; HaX mapping on `talk_to_gary` | Val, Bernie, Kim, Reeves, Hodan, Ms Chen, credits |
| `cover_restored` | someone with standing has cleared the player | `val`, `bernie:bernie_vouches` | Val, night staff exchange, credits |
| `insider_evidence_partial` | some evidence of an inside man | seven setters across objects and conversations (`sc` comment "Seven different things set insider_evidence_partial"); Kim's `fire_drill` no longer sets it | objectives; Kim's "Was it you?" option |
| `insider_badge_id_found` | badge number known (flag 4) | HaX mapping | objectives, HaX naming |
| `insider_identified` | Reeves named | `hax:badge_named_reeves`; `asset` | Kim, Bernie, Val, relay, debrief |
| `insider_method_confirmed` | ENTROPY's handling note read | object | Reeves, debrief |
| `ghost_strike_go` | flag 4 submitted; strike armed | HaX mapping | timer |
| `bed2_pump_hijacked`, `bed2_crisis_live` | strike running | timer | ward barks, lights, console |
| `bed2_saved_at_bed` / `bed2_found_by_doyle` / `bed2_arrested` / `bed2_back` | how the strike ended | timers | Doyle, HaX, Ghost, debrief, credits |
| `bed2_arrest_known_at_decision`, `bed2_warning_seen` | arrest preceded the decision; console warned | Ghost mapping; console route variant | Bed 2 fate test (debrief, relay, credits, Ghost) |
| `patient_bed2_deceased` | Mrs Hargreaves has died on screen | `bed2_late_decline` timer | Doyle, relay, Ghost |
| `ghost_clinical_cut` | port 17 lead pulled | object | Ghost, Gary, lights, debrief |
| `left_lobby`, `bed4_crisis_live` | first exit from the lobby; Bed 4's slow-path crisis is live (set with the offline route, cleared by timer `bed4_news_settled` 15 s after `bed4_window_closed`) | HaX mappings, the timer | HaX texts only (R4 m7) |
| `bed4_news_settled` | the Bed 4 outcome news has been heard (15 s after `bed4_window_closed`) | timer `bed4_news_settled` | nothing reads it; it keeps the timer alive at init |
| `naming_nudge_due` | a naming nudge was owed at the decision (badge found, Reeves not named) | HaX setter on `ransom_decision_made`, or on flag 4 when the decision came first | Bed 4 outcome texts; the late nudge after the strike |
| `ransom_decision_made` | restore route chosen | HaX mappings | nearly everyone |
| `paid_ransom`, `ghost_keys_used` | route | HaX mappings | exported to m03 (`sc` importGlobals comment "Exports: m03 reads paid_ransom, ghost_keys_used..."). S11: paying skips `locate_safe`, `gather_pin_clues` and `crack_safe_pin` if still open |
| `ward_recovering` | any route but offline-only | HaX mappings (three routes set it true in `sc`) | patients, Doyle, debrief, credits |
| `slow_path_window_open` | offline-only route | HaX mapping | Bed 4 timers, HaX |
| `bed4_manually_stabilised`, `patient_bed4_deceased` | Mr Pryce's fate | `bed4`/`raval`; timer | debrief, credits, relay |
| `restore_aftermath_shown`, `bay_b_death_told` | 60 s after the decision; Bay B death announced | timer; Doyle/HaX mappings | Doyle, HaX, relay |
| `ghost_offer_made`, `ghost_deal_accepted`, `ghost_deal_refused` | state of Ghost's offer | `ghost` | console route gate, HaX, debrief (the relay confirm text reads `ghost_keys_used`) |
| `offline_keys_recovered`, `kim_has_escrow_keys` | keys taken; shown to Kim | object; `kim:hand_keys` | Kim, Ghost, console |
| `advised_board_pay/refuse/time` | what the player told Kim | `kim:ransom_decision_input` | debrief |
| `gary_protected`, `kim_statement_given`, `kim_guilt_revealed` | Gary on the record; Kim's signed statement; Kim admitted the deferral | `gary`, `kim` | debrief, credits. S11: `kim_statement_given` also completes `learn_about_scapegoating` |
| `exposed_hospital` | evidence sent | `relay` | debrief, credits, m03 |
| `insider_asset_arrested/escaped/exposed`, `reeves_stance`, `reeves_fate` | Reeves's end | `asset`, `relay`, `closing` | debrief, credits, m03 |
| `bernie_vouched`, `val_vouched`, `val_opened_office`, `val_caught_picking` | who stood up; how Val was passed | `bernie`, `val` | debrief, credits |
| `accused_wrong_suspect` | a wrong accusation was pushed | `gary`, `kim`, `val` | debrief, credits |

## 9. Open inconsistencies

Real = the source disagrees with itself. Suggested fixes are for a later pass; no game file was changed.

| # | Item | Real? | Quotes | Suggested resolution |
|---|---|---|---|---|
| 1 | Gary's title after a good outcome | Real, minor | `closing:npc_outcomes_exposed` "He's IT Security Director now"  vs `closing:npc_outcomes_quiet` "he's Director of Cyber Security now" | FIXED 6 Dec (exposed branch now says Director of Cyber Security). Was: Different branches, but pick one title unless the difference is meant |
| 2 | `ward_recovering` comment | Real (comment only) | `closing` comment "(ransom or combined)" vs `sc` free-keys mapping also sets `ward_recovering` true, and "The wards were back inside the hour" | FIXED 6 Dec. Was: Fix the comment: "any route but offline-only". No behaviour bug: `patient_outcomes` tests `ghost_keys_used` first |
| 3 | Reeves's length of service | Real (voice style vs dialogue) | `sc` style "eleven years on the same post" vs `kim:hub` "since the summer", Val "since about July", Bernie "never ... before July" | Change the style text to "since July"; "eleven years" is Bernie's number |
| 4 | Which bay the ECMO patient is in | Real, minor | `ghost:on_proftpd_exploited` "Six beds in the first bay, a woman on ECMO in the next" vs `doyle:ward_tour` "Six beds in this bay" with Bed 2 in it | FIXED 6 Dec. Was: Reword Ghost's line: the woman on ECMO is in the first bay |
| 5 | Paid-route speed | Real, minor | `sc` Ghost text "Thirty minutes if they pay me" and console "½ HOUR MORE" vs console data `etaHours` 1 and debrief "inside the hour" | Keep the spoken lines; set the data field to match or leave (not shown) |
| 6 | Who "authorised" the drill | Real, minor | `relay` "authorised the fire-drill device" vs drill slips "Requested by: G. REEVES ... Approved by: ____" and Kim "Ask Val Okonkwo who signed for it" | FIXED 6 Dec. Was: Relay line: "requested the fire drills". Kim's line is her belief, fine |
| 7 | Which doors the drill held | Check | drill slip "Ward 3, Exec corridor, north doors to comms relay" vs equipment log "held the server-room doors" | FIXED 6 Dec (round 2, E66). The slip's Area line now reads "Ward 3, Exec corridor, server room and north doors to comms relay" |
| 8 | Ghost's free-keys time | Not real | "Clean recovery. One hour." (`ghost:on_recovery_console`), "by half seven" (`sc`), console "1 HOUR MORE" | Consistent |
| 9 | Outage time | Not real | "02:47" / "two forty-seven" vs "quarter to three" | Spoken rounding. Keep documents at 02:47 |
| 10 | Ransom clock | Not real | HaX "12-hour clock" vs terminal timer 10.6 hours | 02:47 + 12 h = 14:47; 10.6 h left at about 04:10 |
| 11 | Founding year "inferred" | Not real | plaque text states the year (`sc` "Founded ..."); Doyle: "the year this place was founded. It's on the plaque" | Stated in game. It is also a code, so not written here |
| 12 | Reeves as the inside contact "inferred" | Not real | `asset:confrontation_the_call` "I rang control from that phone"; credits "GRAHAM REEVES (badge SC-4471)" | Stated outright. The ENTROPY documents never name him, by design |
| 13 | "B.N." = Bernie Nwosu | Not real | key cabinet "Reception (B. Nwosu)"; card signed "B.N." | Consistent; inferred but safe |
| 14 | Bernie "the husband" | Not real | `sc` comment "the husband Bernie walked round three wards" | Means the husband whom Bernie walked round (`bernie:ask_situation` "looking for his wife"). Bernie is a woman |
| 15 | Pronouns: Netherton | Settled | `brief:start` "a tall man" | he |
| 16 | Pronouns: Nightshade | Settled | `closing:q_pin_cracker` "He's still grinning" | he |
| 17 | Pronouns: Agent HaX | Open | only comments: `sc` "in her own knot"; `hax` "she lays out the routes" | she, by comment and voice only. No dialogue line uses a pronoun; keep it that way or confirm with the owner |
| 18 | Suit colour | Not real | "dark suit" (`bed5`), "A man in a suit" (`hodan`), "Plain suit" | Compatible |
| 19 | Combined route has no death bark | Not real | Doyle "Bay B's calling families in." vs credits "PATIENT DEATHS: 2" | When `bay_b_cr_death` is set Doyle says "Bay B's just rung. We've lost the first of the two. Her daughter got here in time."; the debrief states the deaths |
| 20 | Scanner vs MRI | Not real | spoken "scanner"; documents "MRI" | Same item. Dialogue says "scanner" |
| 21 | "since May" vs "six months" | Not real | first warning 17 May; tonight 15 November | Six months is right |
| 22 | Countdown comment | Real (comment only) | `sc` comment "the ONE visible countdown" vs three timers with a countdown (`bed4_slow_path_window`, `bed4_death_window`, `bed2_pump_window`) | FIXED 6 Dec. Was: Fix the comment |
| 23 | Stale index in a comment | Real (comment only) | `sc` Ghost list comment "index 12" for the paid text, which is index 16 | FIXED 6 Dec. Was: Fix the comment |
| 24 | Bed 2 chart time | Check | paper chart "06:00 obs" | FIXED 6 Dec (round 2, E67). The chart now reads "04:00 obs", an hour already past at the 04:10 arrival |
| 25 | ZDS invoice discount | Check | items sum to the total with "15% ENTROPY discount applied" | FIXED 6 Dec (round 2, E68). The phrase is dropped; the lines total $55,000 |

## HaX mid-mission gates (MI3, 23 Dec)

- The phone hub's "what's left?" topic is hidden while the Ward 3 strike is live (`bed2_crisis_live`); "Who'd have the boardroom code?" is hidden in the boardroom (`in_conference_room`); the Ghost-deal topic ("You still make the final choice at that relay") is hidden after the send (`relay_decision_sent`).
- Knocked-out staff are not offered: Val (`guard_knocked_out`: no booking-options topic, no "Ask Val.", recap "Val's out cold. Get through her office door yourself."), Gary (`gary_ko`: no "How do I get Gary to cooperate?" or "What if Gary won't play?"; recap "Gary's out cold. His keycard will be on the floor where he fell. Pick it up." until the card is held), Sister Doyle (`ward_nurse_ko`: the cut-arm tier-3 nudge says "pull its lead", and the recap drops "Doyle's resetting it now.").
- The recap after flag 1 with the offline keys already in hand asks only for the restore point; after accepting Ghost's deal it says the offline keys give "a route that owes Ghost nothing"; with the PIN cracker in hand the PIN-safe ladder says to clamp it on rather than fetch it.
