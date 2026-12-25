// ===========================================
// Mission 6: NPC - Dr. Irina Volkova
// CTO of HashChain Exchange, recruitable asset
//
// PASS 2:
// - Never reaches DONE (lesson 21): every exit is #exit_conversation -> hub,
//   and after her fate is settled, -> after_choice.
// - A player who opened badly (trust -5) could never earn the wordlist: the
//   hub had no way to build trust. Two once-only topics now do.
// - The cloner route the badge's observation promised now exists
//   (rfidCard on the NPC + #clone_keycard, m03 pattern).
// - Her fate was reachable only through trust >= 20 AND the blockchain
//   evidence, so a player who never earned her trust could not end the
//   mission. Once the fund is found, "drop the cover" is always offered.
// - The fate tags only set irina_fate_decided; the task completes from a
//   mapping once the conclusion aim is open (lesson 27).
// - Canon (lesson 39): SAFETYNET has no arrest powers. She is detained and
//   handed to the police with the evidence; no sentencing promises.
// - Cover is the FCA, not FinCEN.
//
// PASS 3:
// - P1: the cloner is in the start kit, so the clone option no longer reads
//   an inventory has_* VAR (person chat re-syncs those from HER itemsHeld, so it went
//   false after she handed over the wordlist). Clone rule: the tag sits on a
//   throwaway line, irina_badge_cloned comes from HaX's card_cloned mapping,
//   and a cancelled clone leaves the option on offer.
// - P9: she holds the spare executive badge and hands it over once the fund
//   is found, whatever her trust or fate. irina_exec_badge_given comes from
//   the pickup mapping. exec_badge_turn hides the option only until the
//   player's next choice, so a failed give can always be asked for again.
// - P10: her research notes (read_irina_notes) give a low-trust player a way
//   to turn her.
//
// PASS 4 (design):
// - Fix 3 (round 2, M3): a turned Irina gives Satoshi's safe code and, while
//   the fund isn't found, narrows the slot puzzle (6120 is his auditors' decoy;
//   nothing inside her six-hour hold is his) without naming the slot. Once the
//   player has the settlement log she checks a slot they name (slot_check);
//   a right answer sets irina_confirmed_slot for the debrief and credits.
//   Told, not handed over: a held text_file would drop readable on a KO
//   (E20/E22). A detained Irina gives nothing.
// ===========================================

VAR irina_trust = 0              // -50 to 100 scale  Synced scenario global (scenario design R1, M1: survives a reload)
// Pass 5 A3: synced scenario global, written with #set_variable so HaX's
// conversation_closed mapping can see it. Left true when her first
// conversation closes, it strains the cover (cover_strained).
VAR irina_suspicious = false
VAR moral_conflict_revealed = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR shown_casualties = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR shown_architects_fund = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR recruitment_offered = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR recruitment_refused = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR badge_discussion = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR exec_badge_turn = -1   // TURNS() at the last hand-over; cleared on every reopen (dialogue C1, D6-41: TURNS() resets on a page reload)
VAR shown_signature = false  // Dialogue C1 (D6-2): she has seen the fund's authorisation line, and only that
VAR asked_research = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR asked_paperwork = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR first_meeting = true

// Synced from scenario globals / inventory
VAR player_name = "Agent 0x00"
VAR found_blockchain_evidence = false
VAR found_architects_fund = false
VAR irina_recruited = false
VAR irina_arrested = false
VAR irina_fate_decided = false // Synced scenario global: Irina recruited or detained; also set by her npc_ko mappings
VAR found_password_lists = false   // set by the pickup mapping (lesson 26)
VAR irina_badge_obtained = false   // set by the pickup mapping (lesson 26)
VAR irina_badge_cloned = false     // set by HaX's card_cloned mapping (clone rule)
VAR irina_exec_badge_given = false // set by the pickup mappings (lesson 26)
VAR read_irina_notes = false       // onPickup of her research notes (P10)
VAR architect_identity_found = false // file taken from the safe (PASS 4 fix 3)
VAR executive_safe_opened = false // safe opened, file may still be inside
VAR read_settlement_log = false      // settlement log picked up (round 2, M3)
VAR traced_fund_slot = false         // settlement tracer solved (M6: show-the-trace route)
VAR tracer_matched_ransom = false    // synced: one of the three tracer matches (R3 m7)
VAR tracer_matched_zeroday = false
VAR tracer_matched_social = false
VAR flag2_submitted = false          // story pass: the drop-site paid out the Ledger Hold Log
VAR irina_ledger_leverage = false    // story pass: synced; she was turned with her own holds (debrief)
VAR exchange_infiltrated = false // Synced scenario global: set by HaX when her first chat closes (M1)
VAR slot_checked_visit = false // Synced scenario global (puzzle chains M1 / R2 M-R2-1): one slot check per visit to the console; HaX's room_entered:data_center mapping clears it, so a reload doesn't
VAR cover_strained = false   // Pass 5 A3: synced; the floor has a reason to ring the FCA
VAR given_time = false  // Synced scenario global (scenario design R1, M1: survives a reload)
VAR wordlist_handed = false   // playtest D4: menu latch, same conversation
VAR badge_handed = false
// S2 (m06 story rework): synced scenario globals, declared by the scenario.
VAR satoshi_confronted = false
VAR satoshi_ko = false         // synced: KO route says he is down, not in custody
VAR assets_decided = false     // set by the Satoshi ink and by the phone's decision: the detention has happened
VAR irina_heard_arrest = false // set here once she has been told
VAR transfer_started = false
VAR sweep_1_lost = false
// Final round (m03 pattern): set by every exit, so the resting knot's re-entry
// line shows on a reopen and never in the same batch as a goodbye.
VAR hub_quiet = false
VAR mixer_hold_said = false // ink-local: the mixer refusal prints once per conversation

// ===========================================
// INITIAL MEETING
// ===========================================

=== start ===
#speaker:irina_volkova
~ exec_badge_turn = -1
~ mixer_hold_said = false
{irina_fate_decided:
    -> after_choice
}
// Once she has been offered recruitment she names the arrest herself (recruitment_decision)
{assets_decided and not irina_heard_arrest and not irina_fate_decided and not recruitment_offered:
    -> heard_arrest
}
// Playtest D1: the openers used to sit inside {first_meeting:} with no divert,
// so they fell through into the hub and all seven options showed at once. A
// first pick from the hub discarded the openers and capped trust at 10.
// Scenario design R1 (M1): ink-local state is lost on a page reload, so the
// first meeting is keyed on the synced exchange_infiltrated (set by HaX when
// her first chat closes), and her trust and once-only topics are synced
// globals of the same names.
{first_meeting and not exchange_infiltrated:
    -> first_meeting_scene
}
~ first_meeting = false
Dr. Irina Volkova: Back again. What do you need?
~ hub_quiet = true
-> hub

=== heard_arrest ===
#speaker:irina_volkova
// R3 n3: a player who first meets her after the arrest skips first_meeting_scene, so the task completes here too.
#complete_task:meet_irina
// R3 R2 m1: a KO brings security, not police, until the call-in.
{satoshi_ko:
    Dr. Irina Volkova: Security ran to his wing. They say he's on the floor.
- else:
    Dr. Irina Volkova: I saw the police go through to his wing.
}
Dr. Irina Volkova: Is it true? The fund, the cells.
+ [Yes. It's all in the file.]
    ~ irina_heard_arrest = true
    #set_variable:irina_heard_arrest=true
    -> hub
+ [Not here. Walk me through your mixer first.]
    ~ irina_heard_arrest = true
    #set_variable:irina_heard_arrest=true
    -> hub

=== first_meeting_scene ===
#speaker:irina_volkova
// Engine robustness audit (m01-m08): the met flag is set in each opening choice, not
// before the opening, so an Esc (this knot owns the choices, so a reopen re-runs it) or a
// reload at these choices brings the opening back instead of skipping to the hub.
// Review M1: the only other route to this task was taskOnKO.
// A chat closed at these choices can be reopened after the detention, so start's test is repeated
{assets_decided and not irina_heard_arrest and not irina_fate_decided and not recruitment_offered: -> heard_arrest}
#complete_task:meet_irina
Narrator: A sharp-eyed woman in her mid-thirties looks up from three monitors of transaction graphs.

Dr. Irina Volkova: You must be the FCA. Dr Irina Volkova, Chief Technology Officer.

Dr. Irina Volkova: A supervisory visit. Always a pleasure, I'm sure.

+ [Thanks for making the time, Dr Volkova. I know these visits are a nuisance.]
    ~ first_meeting = false
    ~ irina_trust += 15
    #influence_increased
    -> professional_response

+ [Let's be quick. I need your servers, your logs and your wallets.]
    ~ first_meeting = false
    ~ irina_trust -= 5
    #influence_decreased
    ~ irina_suspicious = true
    #set_variable:irina_suspicious=true
    -> suspicious_response

+ [Thirty-seven papers and nearly three thousand citations. I've read some of your work.]
    ~ first_meeting = false
    ~ irina_trust += 25
    #influence_increased
    -> academic_response

=== professional_response ===
#speaker:irina_volkova
Dr. Irina Volkova: Courtesy. Your colleagues usually treat us as criminals from the first handshake.

Dr. Irina Volkova: We run a privacy exchange. The law permits those, last time I read it.

-> audit_discussion

=== suspicious_response ===
#speaker:irina_volkova
Dr. Irina Volkova: Eager, aren't you?

Dr. Irina Volkova: Supervisors start with paperwork. Customer checks, anti-laundering. You went straight for the machines.

-> audit_discussion

=== academic_response ===
#speaker:irina_volkova
Dr. Irina Volkova: You read my work? Most people from your side see "cryptographer" and hear "hacker".

Dr. Irina Volkova: I built this exchange on sound principles. Zero-knowledge proofs, homomorphic encryption. Things I can defend.

-> academic_discussion

=== academic_discussion ===
#speaker:irina_volkova
{assets_decided and not irina_heard_arrest and not irina_fate_decided and not recruitment_offered: -> heard_arrest}
Dr. Irina Volkova: My research is about financial privacy. Governments should not be able to read every transaction a person makes.

Dr. Irina Volkova: I would call that a privacy position. Your office calls it something else.

+ [Financial surveillance worries me too. I understand the principle.]
    ~ irina_trust += 10
    #influence_increased
    Dr. Irina Volkova: Then we have that much in common.
    -> hub

+ [It also launders money. That's why I'm here.]
    ~ irina_trust += 5
    #influence_increased
    Dr. Irina Volkova: Fair. Ask for what you need and I'll show you it's documented.
    -> hub

=== audit_discussion ===
#speaker:irina_volkova
Dr. Irina Volkova: So what does the FCA want to see? Our customer checks are compliant. Our monitoring meets the thresholds.

{irina_suspicious:
    Dr. Irina Volkova: Unless you are looking for something that isn't on a checklist.
}
-> hub

// ===========================================
// CONVERSATION HUB
// ===========================================

=== hub ===
// The detention can be decided while this chat is parked here, so start's test is repeated
{assets_decided and not irina_heard_arrest and not irina_fate_decided and not recruitment_offered:
    -> heard_arrest
}
{ hub_quiet:
    ~ hub_quiet = false
    ~ exec_badge_turn = -1
- else:
    Dr. Irina Volkova: {&Go on.|What else?|Yes?}
}
// Dialogue C1 (D6-6): newest topics first, so the choice that matters now
// sits at the top. Order only; conditions unchanged.
+ {recruitment_offered and not irina_recruited and not recruitment_refused} [I need an answer, Dr Volkova.]
    -> recruitment_decision

+ {found_architects_fund and not recruitment_offered} [I'm not from the FCA. I'm SAFETYNET, and your exchange banks ENTROPY.]
    -> reveal_identity

+ {irina_trust >= 20 and found_blockchain_evidence and not shown_casualties} [There's something you need to see, Dr Volkova.]
    -> show_blockchain_evidence

+ {found_architects_fund and not irina_exec_badge_given and TURNS() > exec_badge_turn and not satoshi_confronted and not satoshi_ko} [Satoshi's wing. You've a badge for it.]
    -> exec_badge_handover

+ {badge_discussion and not irina_badge_obtained and not badge_handed and not irina_badge_cloned} [I need to check your office reader. Can I borrow your badge?]
    -> badge_followup

+ {not irina_badge_obtained and not badge_handed and not irina_badge_cloned} [(Let the cloner read her badge while she talks.)]
    -> clone_badge

+ {not found_password_lists and not wordlist_handed} [I'll need to test your password strength. What do people here actually use?]
    -> request_passwords

+ {irina_suspicious and not asked_paperwork} [Let's start again, properly. Walk me through your anti-laundering procedures.]
    -> paperwork_topic

+ {not badge_discussion} [Tell me about your door access.]
    -> discuss_badges

+ {not asked_research} [What's the post-quantum work on your second screen?]
    -> research_topic

+ [That's all for now.]
    #speaker:irina_volkova
    { not found_architects_fund:
        Dr. Irina Volkova: I'll be here. The traders know where to find me.
    - else:
        {irina_trust >= 30:
            Dr. Irina Volkova: Find me if you need anything else.
        - else:
            {irina_trust >= 0:
                Dr. Irina Volkova: Alright. I'll be here.
            - else:
                Dr. Irina Volkova: Fine.
            }
        }
    }
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// ===========================================
// REQUEST PASSWORDS (the wordlist)
// ===========================================

=== request_passwords ===
#speaker:irina_volkova
// Playtest D1: trust >= 15 is reachable on every opener (professional 15;
// academic 25+; efficient -5 +10 paperwork +10 research = 15), so the
// passphrase clue can never be lost.
// Blind-playtest minor m3: the rule is one stated threshold (trust 15), and the
// refusal names a topic still in the hub that earns it (research, procedures).
{irina_trust >= 15:
    ~ irina_trust += 5
    #influence_increased
    ~ wordlist_handed = true
    #give_item:text_file:m06_password_dictionary
    {irina_trust >= 20:
        Dr. Irina Volkova: Reasonable request for a supervisor. Here.
    - else:
        Dr. Irina Volkova: Fine. You'd find it on the file server in ten minutes anyway. Here.
    }

    Dr. Irina Volkova: My own audit wordlist. Every crypto firm on earth picks from the same short list of words and bolts a year on the end.

    Dr. Irina Volkova: Sixty-one per cent of our staff accounts fell to that list last time I ran it. Management's response was to stop me running it.

    Dr. Irina Volkova: The service accounts on the backend are worse. They don't even get the year.
    -> hub
- else:
    Dr. Irina Volkova: I don't know you well enough to hand a visitor our credential data.

    {
    - not asked_research and irina_suspicious and not asked_paperwork:
        Dr. Irina Volkova: You haven't asked me one thing about the work yet. Start there.
    - not asked_research:
        Dr. Irina Volkova: You haven't asked about my research. Start there.
    - irina_suspicious and not asked_paperwork:
        Dr. Irina Volkova: Ask me what a supervisor would ask. Procedures. Then we'll see.
    - else:
        Dr. Irina Volkova: Ask me again once we've talked a little longer.
    }
    -> hub
}

// ===========================================
// TRUST-BUILDING TOPICS
// ===========================================

=== research_topic ===
#speaker:irina_volkova
~ asked_research = true
~ irina_trust += 10
#influence_increased

Dr. Irina Volkova: Post-quantum key exchange. Lattice-based. The day a quantum computer breaks elliptic curves, every wallet on earth is readable, and I would rather we were ready than surprised.

Dr. Irina Volkova: It's the part of this job I'm still proud of.
-> hub

=== paperwork_topic ===
#speaker:irina_volkova
~ asked_paperwork = true
~ irina_trust += 10
#influence_increased
~ irina_suspicious = false
#set_variable:irina_suspicious=false

Dr. Irina Volkova: Now that's a supervisor's question.

Dr. Irina Volkova: Every flagged transaction comes to me personally. I review it, I decide, I sign it off. That part I do by the book.
-> hub

// ===========================================
// BADGE (lend or clone)
// ===========================================

=== discuss_badges ===
#speaker:irina_volkova
~ badge_discussion = true

Dr. Irina Volkova: Badges. Trading floor for staff, this one for my office, executive badges for Satoshi's wing.

Dr. Irina Volkova: Four years round my neck. The badges are the one part of our security I'd defend. #delivery: a touch of pride

Dr. Irina Volkova: Satoshi is paranoid about doors and careless about passwords. Exactly backwards.
-> hub

=== badge_followup ===
#speaker:irina_volkova
// Pass 5 A3: with the cover strained she wants more before she lends it; the
// cloner route is unchanged.
{(irina_trust >= 25 and not cover_strained) or irina_trust >= 35:
    ~ irina_trust += 5
    #influence_increased
    ~ badge_handed = true
    #give_item:keycard:m06_cto_badge
    Dr. Irina Volkova: Bring it back. And don't tell facilities I handed it over. They'll write a memo about it. #delivery: handing it over, wry

    Dr. Irina Volkova: West door.
    -> hub
- else:
    // Round 2 (R2-m2): her own suspicion comes first, at any trust. (Trust 25
    // can't be reached with the suspicion unrepaired: the repair topic clears it.)
    {
    - irina_suspicious:
        Dr. Irina Volkova: You came in asking for my wallets before my paperwork. My badge stays on my neck.
    - cover_strained and irina_trust >= 25:
        Dr. Irina Volkova: There's been talk about you tonight. Until it stops, my badge stays on my neck.
    - else:
        Dr. Irina Volkova: My badge stays on my neck for a visitor I met tonight. Nothing personal.
    }

    Narrator: Her lanyard hangs open at her collar, well within a cloner's range.
    -> hub
}

// ===========================================
// CLONE THE BADGE (start-kit cloner; m05 clone shape)
// ===========================================
// Narration, the tag on a throwaway line (the RFID minigame takes over), then
// a debrief that reads the synced global. A cancelled clone leaves
// irina_badge_cloned false, so the hub option comes back as the retry.

=== clone_badge ===
#speaker:narrator
Narrator: You keep her talking about lattices and bring the cloner in your pocket within range of her lanyard.
#clone_keycard:cto_badge
Narrator: She keeps talking.
-> clone_debrief

=== clone_debrief ===
{irina_badge_cloned:
    #speaker:narrator
    Narrator: One pass, EM4100, a clean copy. She never noticed.
    #speaker:irina_volkova
    Dr. Irina Volkova: ...anyway. You didn't come here for a lecture on the maths.
- else:
    #speaker:narrator
    Narrator: The cloner didn't get a clean read.
}
-> hub

// ===========================================
// THE SPARE EXECUTIVE BADGE (P9)
// ===========================================
// Offered from the hub and from after_choice once the fund is found. She
// hands it over whatever her trust; a detained Irina doesn't look up.

=== exec_badge_handover ===
~ exec_badge_turn = TURNS()
{irina_arrested:
    #speaker:narrator
    #give_item:keycard:executive_access_badge
    Narrator: The spare executive badge is in her top drawer, under a reader-install manual. You take it.
    -> after_choice
}
// Dialogue C1 (D6-2): the signature only. The casualty line is saved for the
// evidence scene or the reveal, so she reads the deaths once and reacts once.
{not shown_signature and not shown_architects_fund:
    ~ shown_signature = true
    #speaker:narrator
    Narrator: You show her the authorisation line on the fund page, and nothing else.
    #speaker:irina_volkova
    Dr. Irina Volkova: Satoshi's Ghost. He signs the money with that name. He thinks it's funny.
    {not recruitment_offered:
        Dr. Irina Volkova: You're not from the FCA. ...No. Don't tell me yet. #delivery: quietly
    }
}
Dr. Irina Volkova: His wing is through the east door of the data centre. He'll be at his desk. He always is.
#give_item:keycard:executive_access_badge
Dr. Irina Volkova: I put the readers in on his floor. Facilities lent me a spare to do it and never asked for it back. Here.
{irina_fate_decided:
    -> after_choice
}
-> hub

// ===========================================
// SHOW THE EVIDENCE
// ===========================================

=== show_blockchain_evidence ===
#speaker:narrator
~ shown_casualties = true
Narrator: You lay Priya's write-up on her desk. Money in from the cells, money back out.

#speaker:irina_volkova
Dr. Irina Volkova: Where did you get our internal analysis?

+ [You flagged these transactions yourself. You already knew.]
    Dr. Irina Volkova: I flagged them because they were wrong. Not because I knew what they paid for.
    -> evidence_pivot
+ [Never mind where. Read what it pays for.]
    -> evidence_pivot

=== evidence_pivot ===
#speaker:irina_volkova
// Dialogue C1: after a direct reveal she has already read the casualty line.
{
- found_architects_fund and shown_architects_fund:
    ~ irina_trust += 15
    #influence_increased
    Dr. Irina Volkova: The hospital money as well. All of it through my mixer, and all of it to that page.
- found_architects_fund:
    Narrator: You put the fund allocation beside it, open at the casualty projection.
    ~ shown_architects_fund = true
    ~ irina_trust += 15
    #influence_increased
    Dr. Irina Volkova: They costed the deaths. They put a number in a cell and moved on.
- else:
    ~ irina_trust += 15
    #influence_increased
    Dr. Irina Volkova: Ransomware Incorporated. That's the hospital money, pooled. It went through my mixer.
    Dr. Irina Volkova: I told myself it was about privacy. I am finding that harder to say out loud than I used to.
}
~ moral_conflict_revealed = true
// Dialogue C1: after a direct reveal the evidence can still be shown (it was
// never marked shown); go to her answer, not a second reveal.
{recruitment_offered:
    -> recruitment_decision
}
-> reveal_identity

// ===========================================
// REVEAL IDENTITY + RECRUITMENT
// ===========================================

=== reveal_identity ===
#speaker:irina_volkova
~ recruitment_offered = true
Narrator: You put your SAFETYNET credentials on the desk.

// Dialogue C2 (D6-55): pays off "Don't tell me yet." from the badge scene.
{shown_signature:
    Dr. Irina Volkova: I asked you not to tell me.
}
// Dialogue C1 (D6-1): on the direct route she hasn't seen the evidence yet.
{shown_casualties or shown_architects_fund:
    Dr. Irina Volkova: My work. Used to kill people.
- else:
    ~ shown_architects_fund = true
    ~ moral_conflict_revealed = true   // Dialogue C3 (D6-67): she has read the projection
    Narrator: Then the fund allocation, open at the casualty line.
    Dr. Irina Volkova: I wrote the mixer so nobody could see where money went. Not so nobody could see this. #delivery: having read it twice, shaken
}

+ [You built it believing in it. He turned it into this. Help us.]
    ~ irina_trust += 10
    #influence_increased
    Dr. Irina Volkova: I did believe it. Every line of that mixer was a promise to someone who needed hiding. He kept the promise and sold the hiding.
    -> recruitment_decision
+ [You're in this to your neck. Help us now, or answer for it later.]
    ~ irina_trust += 5
    #influence_increased
    Dr. Irina Volkova: I know whose name is on them. You don't have to say it like a sentence. #delivery: flat, controlled
    -> recruitment_decision
+ {satoshi_confronted and assets_decided and not satoshi_ko} [Satoshi's in custody. Help us take apart what he built.]
    ~ irina_trust += 10
    #influence_increased
    Dr. Irina Volkova: Then there is no one left to ask permission from. That is a strange thing to be told.
    -> recruitment_decision
+ {satoshi_confronted and assets_decided and satoshi_ko} [He's out cold in his office. Help us take apart what he built.]
    ~ irina_trust += 10
    #influence_increased
    Dr. Irina Volkova: Then there is no one left to ask permission from. That is a strange thing to be told.
    -> recruitment_decision
+ [Dr Volkova, I'm detaining you. The police will take it from here.]
    -> detain_irina

=== recruitment_decision ===
#speaker:irina_volkova
// Blind-playtest minor G2: trust alone no longer turns her. She turns when
// trust is high AND the player has shown her the trace (Priya's write-up);
// her notes and the Ledger Hold Log are the other proof routes below.
{irina_trust >= 35 and shown_casualties:
    -> recruit_accept
- else:
    // Dialogue C1 (D6-9): true on both routes in, and different on a return.
    {given_time:
        Dr. Irina Volkova: I said I'd think. I'm thinking. It's slower than you'd like.
    - else:
        {
        - assets_decided and shown_architects_fund:
            {not mixer_hold_said:
                // She names the arrest here, so heard_arrest must not tell it again
                ~ irina_heard_arrest = true
                #set_variable:irina_heard_arrest=true
                {satoshi_ko:
                    Dr. Irina Volkova: He's out cold in his office. Extraction's coming for him, and I'm left holding his mixer. That doesn't make me yours.
                - else:
                    Dr. Irina Volkova: They've taken him, and I'm left holding his mixer. That doesn't make me yours.
                }
                ~ mixer_hold_said = true
            }
        - assets_decided:
            ~ irina_heard_arrest = true
            #set_variable:irina_heard_arrest=true
            {satoshi_ko:
                Dr. Irina Volkova: He's out cold. That changes nothing about what I built.
            - else:
                Dr. Irina Volkova: The police have him. That changes nothing about what I built.
            }
        - shown_architects_fund:
            // MS2 routes: true even if the player has already put Satoshi down.
            Dr. Irina Volkova: I've seen it. That doesn't make it easy to turn on the man who pays my staff.
        - else:
            Dr. Irina Volkova: I won't turn on Satoshi because a stranger put a badge on my desk.
        }

        {not shown_architects_fund:
            Dr. Irina Volkova: Financial privacy is a right. If people abuse it, that is on them.
        }
    }
    {shown_architects_fund and not shown_casualties:
        Dr. Irina Volkova: The fund page proves he signed it. Show me it came through my mixer.
    }
    {shown_casualties and not shown_architects_fund:
        Dr. Irina Volkova: You've shown me the mixer. Show me who signed for the money.
    }
    {not shown_casualties and not shown_architects_fund:
        Dr. Irina Volkova: Being pleasant isn't proof of what my mixer moved. Show me where the money went, and who sent it.
    }

    // PASS 3 P10: what she wrote in her own office is leverage.
    + {read_irina_notes} [You wrote "What have I become?" I read it in your office.]
        -> notes_leverage
    // Story pass (2026-11-11): flag 2's Ledger Hold Log is leverage too.
    + {flag2_submitted} [You held all three ENTROPY deposits yourself. Then you let them go on his word.]
        -> ledger_leverage
    // M6: a tracer-only player can show the three ENTROPY deposits through her mixer.
    // The settlement log never names ENTROPY, so that route gets its own line.
    + {found_blockchain_evidence and not shown_casualties} [These three ENTROPY deposits went through your mixer.]
        -> show_trace_to_irina
    + {not found_blockchain_evidence and not shown_casualties and (traced_fund_slot or (tracer_matched_ransom and tracer_matched_zeroday and tracer_matched_social))} [I matched three deposits through your mixer.]
        -> show_trace_to_irina
    + {not found_blockchain_evidence and not traced_fund_slot and not (tracer_matched_ransom and tracer_matched_zeroday and tracer_matched_social) and read_settlement_log and not shown_casualties} [Your settlement log shows the flagged deposits, and your override.]
        -> show_trace_to_irina
    // Review minor 1: a real alternative. Giving her time can turn her.
    // Scenario design R2 (n2): once she's had time, the player can still back
    // out, so "I need an answer" never leaves detention as the only choice.
    + {given_time} [Then I'll leave you to it. For now.]
        {assets_decided:
            Dr. Irina Volkova: Don't take too long. They'll want a statement from me soon.
        - else:
            // MS2 routes: Satoshi may already be out cold, so not "he".
            Dr. Irina Volkova: Don't take too long. People here notice when I go quiet.
        }
        ~ hub_quiet = true
        #exit_conversation
        -> hub
    + {not given_time} [Think about it. I'll come back before anyone else does.]
        ~ given_time = true
        ~ irina_trust += 10
        #influence_increased
        Dr. Irina Volkova: You're giving me time. Nobody in this building has ever done that.
        ~ hub_quiet = true
        #exit_conversation
        -> hub
    + [Then you're complicit. You're detained until the police arrive.]
        ~ recruitment_refused = true
        -> detain_irina
}

=== show_trace_to_irina ===
#speaker:narrator
~ shown_casualties = true
#set_variable:shown_casualties=true
{found_blockchain_evidence:
    Narrator: You show her Priya's write-up: three ENTROPY deposits in, and out through her mixer.
- else:
    {traced_fund_slot or (tracer_matched_ransom and tracer_matched_zeroday and tracer_matched_social):
        Narrator: You show her the tracer: three deposits matched through her mixer.
    - else:
        Narrator: You show her the settlement log: mixer credits, and her override on the flagged deposits.
    }
}
#speaker:irina_volkova
{found_blockchain_evidence or traced_fund_slot or (tracer_matched_ransom and tracer_matched_zeroday and tracer_matched_social):
    Dr. Irina Volkova: Those three went through my mixer. I flagged them, and then I let them go.
- else:
    Dr. Irina Volkova: Those flagged deposits went through my mixer. I signed the override, and then I let them go.
}
~ irina_trust += 15
#influence_increased
~ moral_conflict_revealed = true
-> recruitment_decision

=== notes_leverage ===
#speaker:irina_volkova
Dr. Irina Volkova: You were in my office.
Dr. Irina Volkova: ...Yes. I wrote it, and then I went back to work, because he pays well and it was easier.
Dr. Irina Volkova: I don't want to write it again.
~ irina_trust += 15
#influence_increased
-> recruit_accept

=== ledger_leverage ===
#speaker:irina_volkova
~ irina_ledger_leverage = true
#set_variable:irina_ledger_leverage=true
Dr. Irina Volkova: You've been in the ledger.
Dr. Irina Volkova: "Do not release." I typed it three times. Three times he rang down, and I released them.
~ irina_trust += 15
#influence_increased
-> recruit_accept

=== recruit_accept ===
#speaker:irina_volkova
Dr. Irina Volkova: ...Then I'll help you. On one condition: what I give you tonight gets used. Not buried.

Narrator: You give her your word.

~ irina_recruited = true
~ irina_fate_decided = true
#set_variable:irina_recruited=true
#set_variable:irina_fate_decided=true
{not found_architects_fund:
    Dr. Irina Volkova: His wallet is one of our cold slots. Not 6120. That's the one he shows auditors.
    Dr. Irina Volkova: And my pool holds everything six hours. Anything that landed sooner isn't his.
}
{not architect_identity_found:
    {executive_safe_opened:
        Dr. Irina Volkova: You have his safe open already. Whatever he keeps on The Architect is in there, in a file.
    - else:
        Dr. Irina Volkova: His safe is a year that matters to him. He told me once, as if it were clever.
        Dr. Irina Volkova: Whatever he keeps on The Architect is in there.
    }
}
Dr. Irina Volkova: The pool keys and the wallet map go to your handler tonight, and the name on the account that pays me.

Dr. Irina Volkova: And thank you for treating this as a choice.
{found_architects_fund and not irina_exec_badge_given and not satoshi_confronted and not satoshi_ko:
    -> recruit_badge_offer
}
~ hub_quiet = true
#exit_conversation
-> after_choice

=== recruit_badge_offer ===
#speaker:irina_volkova
+ [Satoshi's wing. You've a badge for it.]
    -> exec_badge_handover
+ [I'll hold you to it.]
    Dr. Irina Volkova: Then come back when you need it.
    ~ hub_quiet = true
    #exit_conversation
    -> after_choice

// ===========================================
// DETAIN
// ===========================================

=== detain_irina ===
#speaker:narrator
Narrator: Irina holds out her wrists.
#speaker:irina_volkova
~ irina_arrested = true
~ irina_fate_decided = true
#set_variable:irina_arrested=true
#set_variable:irina_fate_decided=true

// Dialogue C3 (D6-67): every route here has shown her the projection, so the
// defiant "state overreach" line could no longer play anywhere it fits.
Dr. Irina Volkova: I really did think I was building something good.

Dr. Irina Volkova: All those papers. For this.
~ hub_quiet = true
#exit_conversation
-> after_choice

// ===========================================
// SLOT CHECK (round 2, M3): she confirms, she doesn't solve
// ===========================================

=== slot_check ===
#speaker:irina_volkova
Dr. Irina Volkova: Which one?
+ [2207.]
    -> slot_wrong
+ [3815.]
    -> slot_wrong
+ [4471.]
    -> slot_right
+ [5093.]
    -> slot_wrong
+ [6120.]
    ~ slot_checked_visit = true
    #set_variable:slot_checked_visit=true
    Dr. Irina Volkova: I told you. That's the one he shows auditors.
    -> after_choice
+ [8846.]
    -> slot_wrong
+ [Let me look again.]
    -> after_choice

=== slot_wrong ===
#speaker:irina_volkova
~ slot_checked_visit = true
#set_variable:slot_checked_visit=true
Dr. Irina Volkova: No. Take my cut off each deposit, then check the times against my hold.
Dr. Irina Volkova: Work it through before you ask me again.
-> after_choice

=== slot_right ===
#speaker:irina_volkova
~ slot_checked_visit = true
#set_variable:slot_checked_visit=true
#set_variable:irina_confirmed_slot=true
Dr. Irina Volkova: Yes. Every deposit I cleared ended up there.
-> after_choice

// ===========================================
// AFTER HER FATE IS SETTLED (re-entry, lesson 21)
// ===========================================

=== after_choice ===
#speaker:irina_volkova
{ hub_quiet:
    ~ hub_quiet = false
    ~ exec_badge_turn = -1
- else:
    {
    // m11: when nothing is left to hand over or check, one close line, not "Ask, then."
    - irina_recruited and not (found_architects_fund and not irina_exec_badge_given and not satoshi_confronted and not satoshi_ko) and not (not found_architects_fund and read_settlement_log and not slot_checked_visit) and not (not found_password_lists and not wordlist_handed) and not (not irina_badge_obtained and not irina_badge_cloned and not badge_handed):
        Dr. Irina Volkova: That's all I have for now.
    // MS2 routes: an out-cold Satoshi calls nobody, wallet decided or not.
    - irina_recruited and (assets_decided or satoshi_ko):
        Dr. Irina Volkova: {&What else do you need?|Ask, then.}
    - irina_recruited:
        Dr. Irina Volkova: {&What else do you need?|Ask, then.|Quickly. He calls down at odd hours, and he'll see your badge on the log.}
    - assets_decided:
        Dr. Irina Volkova: They'll want me at the station too. Quickly.
    - else:
        Narrator: She sits very still at her desk and doesn't look up. The police are on their way for her, and she knows it.
    }
}
+ {found_architects_fund and not irina_exec_badge_given and TURNS() > exec_badge_turn and not satoshi_confronted and not satoshi_ko} [Satoshi's wing. You've a badge for it.]
    -> exec_badge_handover
// Pass 5 puzzle chains (M1, D1; R2 M-R2-1): one check per visit to the
// console, so she confirms the player's reasoning rather than doing it for
// them. The latch is synced and clears on entering the data centre.
+ {irina_recruited and not found_architects_fund and read_settlement_log and not slot_checked_visit} [I've read the settlement log. Check a slot for me.]
    -> slot_check
// Pass 5 puzzle chains (M2): turned or detained before she handed over the
// wordlist, it was lost for good and a required task stayed open.
+ {irina_recruited and not found_password_lists and not wordlist_handed} [I still need that wordlist.]
    ~ wordlist_handed = true
    #give_item:text_file:m06_password_dictionary
    Dr. Irina Volkova: Of course. Here.
    -> after_choice
+ {irina_arrested and not found_password_lists and not wordlist_handed} [(Take the wordlist from her desk.)]
    ~ wordlist_handed = true
    #speaker:narrator
    #give_item:text_file:m06_password_dictionary
    Narrator: Her audit wordlist is in the top tray, under a mug. She watches you take it and says nothing.
    -> after_choice
// Pass 5 puzzle chains (m9): a turned Irina can still lend her office badge.
+ {irina_recruited and not irina_badge_obtained and not irina_badge_cloned and not badge_handed} [Can I borrow your office badge?]
    ~ badge_handed = true
    #give_item:keycard:m06_cto_badge
    Dr. Irina Volkova: Take it. There's nothing in there I'm proud of any more.
    -> after_choice
+ [Nothing. Carry on.]
    {
    - irina_recruited and (assets_decided or satoshi_ko):
        Dr. Irina Volkova: Then go. I'll be here when they want me.
    - irina_recruited and sweep_1_lost:
        Dr. Irina Volkova: Then be careful in the executive wing. He's moved the money once already tonight.
    - irina_recruited:
        Dr. Irina Volkova: Then be careful in the executive wing.
    - else:
        Narrator: She doesn't answer.
    }
    ~ hub_quiet = true
    #exit_conversation
    -> after_choice
