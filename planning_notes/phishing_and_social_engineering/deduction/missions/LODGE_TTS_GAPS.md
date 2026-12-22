# eh_lodge: voiced lines with no cached TTS clip (L9 gap list)

Read-only audit at HEAD `2c5b0889b` of `/data/be-deduction` (scenarios/eh_lodge sources are clean against HEAD). Method: `BreakEscape::TtsLineExtractor` (the batch's walker) run in a throwaway `bin/rails runner` script that wrote only to `/data/tmp/scratch/lodge-tts/`. Nothing was generated; no TTS call was made; `tts_cache/eh_lodge/` does not exist.

## Summary

- **As committed at HEAD: 0 voiced lines.** `scenario.json.erb` has no `voice` block on any NPC and no top-level `narrator`, and no phone contact is voiced (no `voiced`, `ring`, `call` or `timedConversation`). The extractor lists 0 lines, and `tts:office_lines[eh_lodge]` reports `Total: 0`.
- **Prospective set (the L9 plan's forced view):** placeholder voice on every person and phone NPC and `voiced: true` on the two phone contacts, in memory only. That yields **392 distinct lines, all uncached** (no clips exist for this mission under any key).
- **Cached clips: 0 (0 files under tts_cache/eh_lodge/). Stale clips to prune: 0.**
- **Not voiced by design (extractor notes, 95):** narrator and action lines, which have no narrator voice (rule 7 keeps actions off the character's voice). Most are `Narrator:` lines and confirm prompts, plus a few unprefixed action lines in the Menon and Oduya knots. These are not in the counts above.

## Count per character (prospective set, all uncached)

| Character | Lines | With #delivery note |
|---|---|---|
| Gwen Pryce (steward) (`ded_l_steward`) | 25 | 2 |
| Kwame Mensah (barman) (`ded_l_barman`) | 33 | 6 |
| Siobhan Doyle (secretary) (`ded_l_secretary`) | 13 | 1 |
| Siobhan's desk line (phone call) (`ded_l_secretary_line`) | 14 | 1 |
| Prof. Harriet Quayle (`ded_l_quayle`) | 43 | 15 |
| Ravi Menon (`ded_l_menon`) | 42 | 12 |
| Delphine Oduya (`ded_l_oduya`) | 43 | 13 |
| Tomasz Wrona (`ded_l_wrona`) | 42 | 13 |
| Mei Lin Hargreaves (`ded_l_hargreaves`) | 43 | 13 |
| Handler (phone text thread) (`ded_l_handler`) | 88 | 1 |
| Hostiles: Dreamer (ded_l_foes) (`ded_l_manifest_dim`) | 4 | 0 |
| Hostiles: robed figure (`ded_l_robed_figure_1`) | 2 | 0 |
| Hostiles: robed doorman (`ded_l_robed_doorman_1`) | 1 | 0 |
| **Total** | **392** | 77 |

Note on the handler: the forced view voices the whole text thread (88 lines, hub and tips included). The engine voices a phone contact only as a call (`call`, `ring`, `voiced`, or `timedConversation`), and a voiced call stops at its home knot, so the handler's real count depends on the decision in L9_TTS_PLAN.md section 7, item 1. The L9 plan counted 51 for the handler, so the two figures differ.

## Lines by character

Each line: the source file and knot (the extractor's path), then the text. `[delivery]` marks a line with a `#delivery:` note. Barks are `npc.bark`.

### Gwen Pryce (steward) (`ded_l_steward`): 25 lines

- `ded_l_steward.json:root.start`: Evening, love! Welcome to Members' Night. Coats go through the hatch, when it agrees to open.
- `ded_l_steward.json:root.start`: Kwame's fridge is full tonight. Help yourself, and put some out where folk are sitting, and you'll soon see who comes.
- `ded_l_steward.json:root.start`: And I keep everyone's lost property. Folk come for their own things.
- `ded_l_steward.json:root.start`: If you take something back, leave it well inside their room, not in a doorway, and they'll fetch it themselves.
- `ded_l_steward.json:root.hub[3].b` [delivery]: Folk are on edge tonight, love. Somebody's been saying things.
- `ded_l_steward.json:root.hub[3].b[10].b`: And I'm keeping my keys on me tonight, love. Sorry.
- `ded_l_steward.json:root.hub[4].b`: Hello again, love. Need anything?
- `ded_l_steward.json:root.gwen_talk_night`: Busy! Forty members, one speaker, and a cloak hatch that sticks if you look at it wrong.
- `ded_l_steward.json:root.gwen_talk_night` [delivery]: And the tide bell went at thirteen minutes past nine, right on time. Gives me the shivers every turn of the tide.
- `ded_l_steward.json:root.gwen_witness`: Past my desk? Only young Mei Lin. Asked me for the loo just after ten past nine.
- `ded_l_steward.json:root.gwen_witness`: Came back up the vestry corridor right after the tide bell, white as a sheet.
- `ded_l_steward.json:root.gwen_witness`: I gave her a biscuit. Students never eat properly.
- `ded_l_steward.json:root.gwen_food`: Kwame's fridge, behind the bar. Cake or pizza, and there's no end to it tonight.
- `ded_l_steward.json:root.gwen_food`: Put it out near where folk are sitting. Anyone peckish will come for some.
- `ded_l_steward.json:root.gwen_keys[7].b`: Would you, love? Bless you. Here's my keys, and the brass one's the cloak hatch.
- `ded_l_steward.json:root.gwen_keys[8].b`: Kind of you, love, but I've mislaid my keys. Again.
- `ded_l_steward.json:root.gwen_lost_property[13].b`: You've had the lot, love. Nothing left in the box but fluff.
- `ded_l_steward.json:root.gwen_lost_property`: Lost property? Folk leave everything with me. Whose?
- `ded_l_steward.json:root.gwen_lp_quayle_give`: The evening's running order, hers.
- `ded_l_steward.json:root.gwen_lp_menon_give`: A spare adaptor, Ravi's.
- `ded_l_steward.json:root.gwen_lp_oduya_give`: A label off the display case, Delphine's.
- `ded_l_steward.json:root.gwen_lp_wrona_give`: The harbour notice, Tomasz's.
- `ded_l_steward.json:root.gwen_lp_hargreaves_give`: A bookplate with Mei Lin's name on.
- `ded_l_steward.json:root.gwen_lp_siobhan_give`: Membership forms, Siobhan's.
- `ded_l_steward.json:root.gwen_leave`: Off you go, love. Mind the step by the font.

### Kwame Mensah (barman) (`ded_l_barman`): 33 lines

- `ded_l_barman.json:root.start`: Evening. Tea, coffee, or the Society's own rum? I'd take the tea. The rum has opinions.
- `ded_l_barman.json:root.hub[0].b` [delivery]: I told them. You pushed.
- `ded_l_barman.json:root.hub[1].b` [delivery]: Still here? I've glasses to polish, and they don't ask questions.
- `ded_l_barman.json:root.hub[2].b`: Back again. What can I get you?
- `ded_l_barman.json:root.hub[2].b`: Another tea? The pot's still warm.
- `ded_l_barman.json:root.hub[2].b`: You again. The rum's still not for you.
- `ded_l_barman.json:root.kwame_talk_bar`: As for tonight, they are drinking like the sea is coming for them. The way the speaker talks, it might be.
- `ded_l_barman.json:root.kwame_talk_bar`: The fridge is full, too. Gwen's orders. Cake or pizza, help yourself.
- `ded_l_barman.json:root.kwame_tattoo`: Tomasz's arms you can see for yourself. The professor's is the surprise: a little blue wave, on her wrist.
- `ded_l_barman.json:root.kwame_tattoo`: Saw it when she reached for her sherry. Didn't say a word. Neither did she.
- `ded_l_barman.json:root.kwame_terrace`: Tomasz was out on the terrace with his pipe when the bell rang, just after ten past.
- `ded_l_barman.json:root.kwame_terrace`: I could see his smoke from here. He came back in smelling like a bonfire, same as always.
- `ded_l_barman.json:root.kwame_glasses`: Glasses. Nobody's cleared the professor's sherry glass, Ravi's cup or Siobhan's mug all night.
- `ded_l_barman.json:root.kwame_glasses`: Whatever's on them is from tonight. I polish the lot at closing, not before.
- `ded_l_barman.json:root.kwame_kind`: Kind of you. Nobody thanks the barman. Have this one on the house. It's only tea.
- `ded_l_barman.json:root.kwame_press_ask[0][0].b`: You've had your answer. The committee knows who's asking now.
- `ded_l_barman.json:root.kwame_press_ask[0][1].b` [delivery]: One more and I tell the committee who's asking questions. Then everyone knows, and things go missing.
- `ded_l_barman.json:root.kwame_press_ask[0][2].b` [delivery]: You're asking again. Keep on, and people will start asking about you.
- `ded_l_barman.json:root.kwame_press_ask[0][3].b`: I pour drinks. I don't tell tales. Lean on me and I'll stop being friendly.
- `ded_l_barman.json:root.kwame_press_off`: Forgotten already.
- `ded_l_barman.json:root.kwame_press[20].b` [delivery]: That's it. The committee hears who's asking, tonight.
- `ded_l_barman.json:root.kwame_press[23].s0`: Everyone here is a bit odd. That's why they joined. The sea gets into people.
- `ded_l_barman.json:root.kwame_press[23].s1`: The members whisper about the undercroft. I don't go down there. Nobody asks me to.
- `ded_l_barman.json:root.kwame_press[23].s2` [delivery]: Enough. That's all I know.
- `ded_l_barman.json:root.kwame_lost_property[13].b`: That's everything from under the bar. You've cleaned me out.
- `ded_l_barman.json:root.kwame_lost_property`: Lost property lives under the bar. Leave things well inside the owner's room, not in a doorway. Whose?
- `ded_l_barman.json:root.kwame_lp_quayle_give`: The vote of thanks card, hers.
- `ded_l_barman.json:root.kwame_lp_menon_give`: Microphone batteries, Ravi's.
- `ded_l_barman.json:root.kwame_lp_oduya_give`: The display case gloves, Delphine's.
- `ded_l_barman.json:root.kwame_lp_wrona_give`: The pilots' night rota, Tomasz's.
- `ded_l_barman.json:root.kwame_lp_hargreaves_give`: The signing pen, Mei Lin had it last.
- `ded_l_barman.json:root.kwame_lp_siobhan_give`: The raffle book, Siobhan's.
- `ded_l_barman.json:root.kwame_leave`: Mind how you go. And don't try the rum.

### Siobhan Doyle (secretary) (`ded_l_secretary`): 13 lines

- `ded_l_secretary.json:root.start`: Secretary's office. If you're after the loo, ask Gwen in the foyer. She'll point you.
- `ded_l_secretary.json:root.hub[3].b` [delivery]: You've a habit of turning up where you shouldn't. Make it quick.
- `ded_l_secretary.json:root.hub[4].b`: Back again? Go on, I've a minute.
- `ded_l_secretary.json:root.siobhan_talk_night`: Forty members, one door system, and a volunteer who installed it from a manual in three languages.
- `ded_l_secretary.json:root.siobhan_talk_night`: I've a confiscated notebook with Gwen and a forum password nobody will change. It's a normal Members' Night.
- `ded_l_secretary.json:root.siobhan_reuse`: Most of them use the same password for everything here. Portal, forum, the lot.
- `ded_l_secretary.json:root.siobhan_menon`: Ravi posts as DeepOne. I set the account up for him myself.
- `ded_l_secretary.json:root.siobhan_menon`: A moderator's handle should be boring. That one came with the forum, and nobody will change it.
- `ded_l_secretary.json:root.siobhan_oduya`: Delphine posts her sale notices as DeepOne too. Ravi lent her the login, and I've told him off twice.
- `ded_l_secretary.json:root.siobhan_oduya`: One login, two people. Nobody knows who wrote what. That's exactly why we don't share them.
- `ded_l_secretary.json:root.siobhan_leave`: Close the door on your way out. The reader logs it either way.
- `npc.bark`: Excuse me. That's my desk.
- `npc.bark`: Lodge papers, lying about? They go on the stand by the door.

### Siobhan's desk line (phone call) (`ded_l_secretary_line`): 14 lines

- `ded_l_secretary_line.json:root.desk_call[7].b`: Secretary's office. We're closing the lodge up for the night.
- `ded_l_secretary_line.json:root.desk_call[8].b`: Secretary's office, Siobhan speaking.
- `ded_l_secretary_line.json:root.claim_alarm` [delivery]: Saltgate, aye. We've the contract with you.
- `ded_l_secretary_line.json:root.claim_alarm`: What is it you need, this hour, on a Members' Night?
- `ded_l_secretary_line.json:root.generic_claim`: Our alarm company? Which firm is that, and who is your account manager?
- `ded_l_secretary_line.json:root.generic_claim`: I don't pass anything to a company I can't name. I'll ring ours and check.
- `ded_l_secretary_line.json:root.give_code`: The loop test. They did say someone might come round tonight.
- `ded_l_secretary_line.json:root.give_code`: I shouldn't read codes down the phone, but you're stood at our panel.
- `ded_l_secretary_line.json:root.give_code[11].b`: The key-safe code is 3917. Have your man change it once he's tested the card.
- `ded_l_secretary_line.json:root.refuse_pushy`: If head office wants it, they can reach me through the contact on our contract.
- `ded_l_secretary_line.json:root.refuse_pushy`: I'm not reading codes back to a voice I can't place.
- `ded_l_secretary_line.json:root.refuse_cold`: I don't give that out over the phone, whoever you are.
- `ded_l_secretary_line.json:root.refuse_cold`: If you're our engineer you'll be on our account, and I'll call the firm to check.
- `ded_l_secretary_line.json:root.wrong_number`: No bother. Night, now.

### Prof. Harriet Quayle (`ded_l_quayle`): 43 lines

- `ded_l_quayle.json:root.start`: Good evening. Harriet Quayle, chair of the Society. You'll be our prospective member. Do sit, if the chairs allow it.
- `ded_l_quayle.json:root.hub[0].b[8].b` [delivery]: Someone has been through my things tonight. I expect I have you to thank. You'll get nothing more from me.
- `ded_l_quayle.json:root.hub[0].b[8].b` [delivery]: So. You think you know what I am. How tiresome of you to be right. You'll get nothing more from me.
- `ded_l_quayle.json:root.hub[0].b[9].b` [delivery]: So. You think you know what I am. Don't expect me to show you anything else.
- `ded_l_quayle.json:root.hub[1].b` [delivery]: Siobhan tells me someone sent Ravi a forged forum renewal tonight. On Members' Night, of all nights.
- `ded_l_quayle.json:root.hub[2].b`: Ah, my seconder. Do sit.
- `ded_l_quayle.json:root.hub[3].b` [delivery]: You again. Keep your hands where the committee can see them.
- `ded_l_quayle.json:root.hub[4].b`: The library is the only quiet room tonight. I can't blame you for coming back.
- `ded_l_quayle.json:root.hub[4].b`: Back among the books. Mind the armchair. It's mine.
- `ded_l_quayle.json:root.hub[4].b`: Still here? The lecture hall must be worse than I thought.
- `ded_l_quayle.json:root.quayle_talk_lecture`: Drowned reefs. Forty slides of coral and one of the speaker's boat. The boat got the applause.
- `ded_l_quayle.json:root.quayle_talk_lecture`: I introduced him, then retired in here. My knees and the hall chairs are no longer on speaking terms.
- `ded_l_quayle.json:root.quayle_talk_society`: Eleven years. Long enough to know every leak in the roof, and which members cause them.
- `ded_l_quayle.json:root.quayle_talk_society`: Gwen has my cane in the cloakroom, so I'm marooned in this armchair. It's not the worst island.
- `ded_l_quayle.json:root.quayle_talk_sea`: The sea keeps better records than we do. Wrecks, reefs, whole villages under the sand. We simply take notes.
- `ded_l_quayle.json:root.quayle_talk_sea` [delivery]: And this was a seamen's chapel. One feels obliged to keep looking at the water.
- `ded_l_quayle.json:root.quayle_show[9].b` [delivery]: You do pry. Very well, since it seems to matter to you.
- `ded_l_quayle.json:root.quayle_show`: We all had our wilder years. Mine simply left a mark.
- `ded_l_quayle.json:root.quayle_show_refused` [delivery]: Certainly not. I know what you think of me.
- `ded_l_quayle.json:root.quayle_gossip` [delivery]: Delphine posts her sale notices as DeepOne. Ravi gave her the password, if you please. Most irregular.
- `ded_l_quayle.json:root.quayle_gossip`: I've read the notices myself, on the library screen. I raised it with the committee. The committee raised its eyebrows.
- `ded_l_quayle.json:root.quayle_bag`: My handbag is my own affair, and the committee's at a pinch. Not yours, I'm afraid.
- `ded_l_quayle.json:root.quayle_favour_ask`: Since you offer. My cane is in the cloakroom, and Gwen's hatch has a mind of its own.
- `ded_l_quayle.json:root.quayle_favour_ask`: Bring it here, would you? I'd rather not hobble across the foyer in front of the members.
- `ded_l_quayle.json:root.quayle_favour_give`: Thank you. One good turn deserves another, so here it is.
- `ded_l_quayle.json:root.quayle_favour_give`: And take this, a Society badge. Members look after their own.
- `ded_l_quayle.json:root.quayle_worry`: Since you ask. I'm standing down as chair at the end of the night. Don't spread it about, or Gwen will bake.
- `ded_l_quayle.json:root.quayle_worry`: Eleven years, and I'd rather not leave to silence. A kind word from the floor would mean a great deal.
- `ded_l_quayle.json:root.quayle_trust_go[9].b`: Thank you. It's a long time since anyone took my side without being asked twice.
- `ded_l_quayle.json:root.quayle_trust_go[10].b` [delivery]: How very kind. I shan't forget it when the water's up.
- `ded_l_quayle.json:root.quayle_trust_go[11].b`: Thank you. I'll hold you to that.
- `ded_l_quayle.json:root.quayle_not_yet`: Of course. Take your time. The tide always does.
- `ded_l_quayle.json:root.quayle_accuse_off` [delivery]: Do finish your sentences, or don't start them.
- `ded_l_quayle.json:root.quayle_accuse_go[9].b` [delivery]: Clever. Rather late, but clever. The tide keeps its own appointments.
- `ded_l_quayle.json:root.quayle_accuse_go[10].b` [delivery]: Eleven years I've kept this Society afloat. Get out of my library.
- `ded_l_quayle.json:root.quayle_accuse_go[11].b`: I see. Then we've nothing more to say.
- `ded_l_quayle.json:root.quayle_accuse_go`: Good evening.
- `ded_l_quayle.json:root.quayle_leave`: Mind the third stair on your way out. It creaks like a committee.
- `ded_l_quayle.json:root.caught_bag[10].b` [delivery]: That is my handbag. Whatever you think you are doing with it, stop.
- `ded_l_quayle.json:root.caught_bag[11].b` [delivery]: I did say stop. The committee will hear of this, quietly.
- `npc.bark`: I'll thank you to keep away from my handbag.
- `npc.bark`: Lecture papers, lying about? Honestly. I'll take them through.
- `npc.bark`: Scanned. The committee will say I fixed it.

### Ravi Menon (`ded_l_menon`): 42 lines

- `ded_l_menon.json:root.start`: Hi! Ravi. I do the website, the projector, and anything with a plug. Mind the cables, they bite.
- `ded_l_menon.json:root.hub[0].b[8].b` [delivery]: Oh. You. Got me, apparently. I'm still not showing you anything.
- `ded_l_menon.json:root.hub[0].b[9].b` [delivery]: Oh. You. I'm not showing you anything else, just so we're clear.
- `ded_l_menon.json:root.hub[1].b` [delivery]: I typed the forum password into a fake renewal page before I'd read the address. Told Siobhan. I'll change it after the show; I can't stop mid-set.
- `ded_l_menon.json:root.hub[2].b`: My favourite person in the building. Don't tell the projector.
- `ded_l_menon.json:root.hub[3].b` [delivery]: Oh. You. I've counted my cables, just so you know.
- `ded_l_menon.json:root.hub[4].b`: Projector's behaving. Touch wood. Touch any wood.
- `ded_l_menon.json:root.hub[4].b`: Hey again! Nothing's on fire, so it's a good night.
- `ded_l_menon.json:root.hub[4].b`: Back? Great. Talk to me before the projector needs me.
- `ded_l_menon.json:root.menon_talk_lecture`: Forty slides of coral. I've seen them all twice, because slide nine keeps freezing on a very judgemental fish.
- `ded_l_menon.json:root.menon_talk_lecture`: The speaker thinks it's a sign. I think it's the adaptor.
- `ded_l_menon.json:root.menon_talk_site`: Website, forum, mailing list. Volunteer, so unpaid, so everyone's an expert on what I should fix next.
- `ded_l_menon.json:root.menon_talk_site`: Half the members still print their emails. I've stopped asking why.
- `ded_l_menon.json:root.menon_talk_doors`: The card readers and the vestry print reader, yes. Followed the manual, mostly. The manual was in three languages and none agreed.
- `ded_l_menon.json:root.menon_talk_doors`: It logs every door. Which is great until somebody asks me to read the log.
- `ded_l_menon.json:root.menon_show[9].b` [delivery]: After earlier? Fine. Quick look, and hands off the keyboard.
- `ded_l_menon.json:root.menon_show`: That's me, the moderator. Very dramatic name. I didn't pick it. The founder did, in 2009.
- `ded_l_menon.json:root.menon_show_refused` [delivery]: No. You don't get the tour any more.
- `ded_l_menon.json:root.menon_gossip`: Tomasz keeps a flask on him, on call or not. Saw him top it up in the AV cupboard.
- `ded_l_menon.json:root.menon_gossip`: Not judging. If I had to steer ships at midnight, I'd want a flask too.
- `ded_l_menon.json:root.menon_bag`: The laptop bag? Work stuff. Volunteer work stuff, which is worse. Not showing you, sorry.
- `ded_l_menon.json:root.menon_favour_ask`: Actually, yes. My spare projector cable is in my coat, in the cloakroom. Gwen's hatch hates me.
- `ded_l_menon.json:root.menon_favour_ask`: Grab it before slide nine dies, would you? The speaker will call it an omen.
- `ded_l_menon.json:root.menon_favour_give`: Legend. Right, one good turn. Keep this to yourself.
- `ded_l_menon.json:root.menon_favour_give`: Oh, and have my spare charger. Tonight's going to be a long one.
- `ded_l_menon.json:root.menon_worry`: Honestly? Siobhan keeps asking who has the forum login, and I may have lent it to a few people.
- `ded_l_menon.json:root.menon_worry`: If anyone asks, could you not mention it? I'll fix it. Next week. Probably.
- `ded_l_menon.json:root.menon_trust_go[9].b`: Thank you. Seriously. I'll change the password tonight. I'll even write it down somewhere sensible.
- `ded_l_menon.json:root.menon_trust_go[10].b` [delivery]: Thanks. You've no idea how much easier that makes tonight.
- `ded_l_menon.json:root.menon_trust_go[11].b`: Thanks. I owe you one.
- `ded_l_menon.json:root.menon_not_yet`: Sure. No rush. I'll be here, fighting slide nine.
- `ded_l_menon.json:root.menon_accuse_off` [delivery]: Know what I am? Tired, mostly. Was that it?
- `ded_l_menon.json:root.menon_accuse_go[9].b` [delivery]: Took you long enough. Doesn't matter now. Nobody turns off what's coming.
- `ded_l_menon.json:root.menon_accuse_go[10].b` [delivery]: I fix their projector for free and this is what I get? Unbelievable.
- `ded_l_menon.json:root.menon_accuse_go[11].b`: Right. Okay. I'm done talking.
- `ded_l_menon.json:root.menon_accuse_go`: We're done.
- `ded_l_menon.json:root.menon_leave`: Cheers. If the screen goes blue, it wasn't me.
- `ded_l_menon.json:root.caught_bag[10].b` [delivery]: Oi, that's my laptop bag. There's a lot of cabling in there and none of it is for sale.
- `ded_l_menon.json:root.caught_bag[11].b` [delivery]: That's twice. I'm counting the cables again.
- `npc.bark`: Hey! You're hovering by my bag. Hands where I can see them.
- `npc.bark`: Who left the AV kit out? I'll put it away before it walks.
- `npc.bark`: Scanned. I'd have preferred a decent HDMI cable.

### Delphine Oduya (`ded_l_oduya`): 43 lines

- `ded_l_oduya.json:root.start`: Delphine Oduya. Oduya Books, on the harbour front. If it's old, odd or damp, I've probably sold it.
- `ded_l_oduya.json:root.hub[0].b[8].b` [delivery]: So I'm on your list. Fair enough, you did your homework. Ask what you like. I'll show you nothing.
- `ded_l_oduya.json:root.hub[0].b[9].b` [delivery]: So I'm on your list. Ask what you like. I'll show you nothing.
- `ded_l_oduya.json:root.hub[1].b` [delivery]: A buyer wrote to my private address tonight. Hardly anyone has it. I answered, and now I wish I'd asked who gave it out.
- `ded_l_oduya.json:root.hub[2].b`: My character witness. Sit, have a drink on me.
- `ded_l_oduya.json:root.hub[3].b` [delivery]: I watch my stock very closely, you know. And my stool.
- `ded_l_oduya.json:root.hub[4].b`: Kwame's rum is improving, or I am getting worse. One of the two.
- `ded_l_oduya.json:root.hub[4].b`: Back for more? I charge for appraisals, but conversation's free.
- `ded_l_oduya.json:root.hub[4].b`: Still browsing? Take your time. The best finds never hurry.
- `ded_l_oduya.json:root.oduya_talk_trade`: Slow, then sudden. Nobody wants a sea chart for ten years, then three people want the same one by Tuesday.
- `ded_l_oduya.json:root.oduya_talk_trade`: Twenty years of Oduya Books this summer. I had a cake. The cake was better than the year.
- `ded_l_oduya.json:root.oduya_talk_lecture`: Front row, as a benefactor must. Reefs, coral, and a man very much in love with his boat.
- `ded_l_oduya.json:root.oduya_talk_lecture`: I clapped at the right moments. I've had practice. I've sat through a great many lectures I paid for.
- `ded_l_oduya.json:root.oduya_talk_society`: The members buy books, and the library sells off duplicates. A dealer goes where the shelves are.
- `ded_l_oduya.json:root.oduya_talk_society`: And the bar is warm. Never underestimate a warm bar on this coast.
- `ded_l_oduya.json:root.oduya_show[9].b` [delivery]: You're very curious for a guest. Still, it's public. Look.
- `ded_l_oduya.json:root.oduya_show`: Ravi set me up with it. My own account kept losing its password, and I kept losing patience.
- `ded_l_oduya.json:root.oduya_show_refused` [delivery]: No. Our business is finished.
- `ded_l_oduya.json:root.oduya_gossip` [delivery]: That girl has been showing everyone a photocopied leaf of the Codex. Restricted, you know.
- `ded_l_oduya.json:root.oduya_gossip`: She showed me too, very proudly. Mei Lin, the student. I'd have kept that quiet in her place.
- `ded_l_oduya.json:root.oduya_bag`: My briefcase? Trade. A dealer never opens her case at the bar.
- `ded_l_oduya.json:root.oduya_favour_ask`: You could, as it happens. My umbrella is on a hook in the cloakroom, and I'd rather not queue at the hatch.
- `ded_l_oduya.json:root.oduya_favour_ask`: It's raining on the harbour front, and the shop is three streets away.
- `ded_l_oduya.json:root.oduya_favour_give`: Wonderful. Fair's fair, so let me pay you back.
- `ded_l_oduya.json:root.oduya_favour_give`: Have a catalogue too, with my card. Every good customer starts somewhere.
- `ded_l_oduya.json:root.oduya_worry`: A buyer of mine may come by. He's nervous about paperwork, and about me.
- `ded_l_oduya.json:root.oduya_worry`: If he asks you, say I'm known here. That's all he needs to hear.
- `ded_l_oduya.json:root.oduya_trust_go[9].b`: Thank you. A good word on this coast is worth more than a first edition.
- `ded_l_oduya.json:root.oduya_trust_go[10].b` [delivery]: Thank you. You've made tonight much simpler for me.
- `ded_l_oduya.json:root.oduya_trust_go[11].b`: Thank you. I won't forget it.
- `ded_l_oduya.json:root.oduya_not_yet`: Of course. Good things are worth waiting for. Ask any collector.
- `ded_l_oduya.json:root.oduya_accuse_off` [delivery]: Careful. In my trade, a claim without provenance is worth nothing.
- `ded_l_oduya.json:root.oduya_accuse_go[9].b` [delivery]: Well read. Pity. Some books only open once, and you've missed the page.
- `ded_l_oduya.json:root.oduya_accuse_go[10].b` [delivery]: Twenty years I've traded on this coast, and you say that to me in a bar?
- `ded_l_oduya.json:root.oduya_accuse_go[11].b`: I see. We're finished here.
- `ded_l_oduya.json:root.oduya_accuse_go`: Good night.
- `ded_l_oduya.json:root.oduya_leave`: Enjoy the evening. Don't lean on the display case. The glass is older than the Society.
- `ded_l_oduya.json:root.caught_bag[10].b` [delivery]: Put that down. That briefcase has been in my family longer than the Society.
- `ded_l_oduya.json:root.caught_bag[11].b` [delivery]: Again? I'm beginning to take it personally.
- `npc.bark`: That's my phone. Please leave it be.
- `npc.bark`: My stool, my briefcase. Step away, please.
- `npc.bark`: Society things, on a bar? Never. They go back in the case.
- `npc.bark`: Scanned. I'll be checking it's a true first edition.

### Tomasz Wrona (`ded_l_wrona`): 42 lines

- `ded_l_wrona.json:root.start`: Tomasz. Harbour pilot. I bring the big ships in when the sea says I may. Sit. The stool is sturdier than it looks.
- `ded_l_wrona.json:root.hub[0].b[8].b` [delivery]: So. You think you read me right. I have nothing more to show you.
- `ded_l_wrona.json:root.hub[0].b[9].b` [delivery]: I hear what you think of me. I have nothing more to show you.
- `ded_l_wrona.json:root.hub[1].b` [delivery]: Siobhan says somebody sent young Ravi a false bill for the forum. I do not read email. The sea never writes.
- `ded_l_wrona.json:root.hub[2].b`: My friend. Sit. The tide can wait for both of us.
- `ded_l_wrona.json:root.hub[3].b` [delivery]: You. I keep an eye on my bag now. Pilots notice things.
- `ded_l_wrona.json:root.hub[4].b`: Good to see you. Most people only talk to me when they want a boat moved.
- `ded_l_wrona.json:root.hub[4].b`: You again. Good. Sit.
- `ded_l_wrona.json:root.hub[4].b`: Still ashore? So am I, for now.
- `ded_l_wrona.json:root.wrona_talk_job`: A ship comes to the bar, I climb up a rope ladder, I tell the captain where the rocks are. Then I climb down.
- `ded_l_wrona.json:root.wrona_talk_job`: Thirty years I do this. The rocks have not moved. The captains still argue.
- `ded_l_wrona.json:root.wrona_talk_night`: On call for the night tide. If the phone rings, I go. If not, I sit here and listen to people talk about coral.
- `ded_l_wrona.json:root.wrona_talk_night` [delivery]: The sea is strange tonight. Flat as a plate, and the gulls won't settle.
- `ded_l_wrona.json:root.wrona_talk_pipe`: My pipe, yes. Gwen won't have it indoors, so I smoke on the terrace like a criminal.
- `ded_l_wrona.json:root.wrona_talk_pipe`: My tin is in my coat in the cloakroom, which is the worst place for it. Never mind.
- `ded_l_wrona.json:root.wrona_show[9].b` [delivery]: After you went through my things? Fine. Look, then.
- `ded_l_wrona.json:root.wrona_show`: Every pilot on this coast has one. We had them done together, the night we qualified. Stupid and young.
- `ded_l_wrona.json:root.wrona_show_refused` [delivery]: No. Not for you, not now.
- `ded_l_wrona.json:root.wrona_gossip`: Not on the forum myself, but Kwame pins the professor's posts behind the bar. "Prof. H. Quayle", every one. Never a handle.
- `ded_l_wrona.json:root.wrona_gossip`: She signs everything. I respect that. A pilot signs the log.
- `ded_l_wrona.json:root.wrona_bag`: My duffel? A pilot's business. Not for show.
- `ded_l_wrona.json:root.wrona_favour_ask`: Yes. My tobacco tin, in my coat in the cloakroom. My knees are too old for that hatch.
- `ded_l_wrona.json:root.wrona_favour_ask`: A pipe on the terrace before the night tide. That is all I ask of this evening.
- `ded_l_wrona.json:root.wrona_favour_give`: Good. A pilot pays his debts. Listen.
- `ded_l_wrona.json:root.wrona_favour_give`: And take my old harbour lamp. It has brought in more ships than I have. Keep it.
- `ded_l_wrona.json:root.wrona_worry`: The harbour office might ring to check on me. Tonight I am on call, you understand. They worry I have had a drink.
- `ded_l_wrona.json:root.wrona_worry`: If they ask you, tell them I'm fit to take the night tide.
- `ded_l_wrona.json:root.wrona_trust_go[9].b`: Thank you. I'll bring the ships in straight tonight. You have my word, and my word is good.
- `ded_l_wrona.json:root.wrona_trust_go[10].b` [delivery]: Thank you. The water will remember your kindness.
- `ded_l_wrona.json:root.wrona_trust_go[11].b`: Thank you. I owe you.
- `ded_l_wrona.json:root.wrona_not_yet`: Fine. The tide does not hurry either.
- `ded_l_wrona.json:root.wrona_accuse_off` [delivery]: Say what you mean, or say nothing. The sea teaches that.
- `ded_l_wrona.json:root.wrona_accuse_go[9].b` [delivery]: So. You read the water. It is still coming in.
- `ded_l_wrona.json:root.wrona_accuse_go[10].b` [delivery]: Thirty years I keep this harbour safe. And you call me that? Go away from me.
- `ded_l_wrona.json:root.wrona_accuse_go[11].b`: Then we are finished talking.
- `ded_l_wrona.json:root.wrona_accuse_go`: Goodbye.
- `ded_l_wrona.json:root.wrona_leave`: Go well. Keep to the lit side of the room.
- `ded_l_wrona.json:root.caught_bag[10].b` [delivery]: That is my bag, friend. Pilots do not like hands in their kit.
- `ded_l_wrona.json:root.caught_bag[11].b` [delivery]: I told you once. The sea is more patient than I am.
- `npc.bark`: You are standing by my bag. Pilots notice these things.
- `npc.bark`: Tide papers. I'll take them through.
- `npc.bark`: Scanned. I never win anything ashore.

### Mei Lin Hargreaves (`ded_l_hargreaves`): 43 lines

- `ded_l_hargreaves.json:root.start`: Oh, hi! Are you new too? I'm Mei Lin. I joined last month and I still can't find the toilets.
- `ded_l_hargreaves.json:root.hub[0].b[8].b` [delivery]: You think you're right about me. Fine. No more showing.
- `ded_l_hargreaves.json:root.hub[0].b[9].b` [delivery]: I don't really want to talk to you. But fine. No more showing.
- `ded_l_hargreaves.json:root.hub[1].b` [delivery]: Did you hear? Someone sent Ravi a fake renewal email. I'm checking every sender twice now.
- `ded_l_hargreaves.json:root.hub[2].b`: My hero! Sit down, I've got so many footnotes to show you.
- `ded_l_hargreaves.json:root.hub[3].b` [delivery]: Um. Hi. I'm keeping my tote on my lap now, if that's okay.
- `ded_l_hargreaves.json:root.hub[4].b`: Have you seen the Codex lectern yet? Nobody will let me near it.
- `ded_l_hargreaves.json:root.hub[4].b`: Hi again! I found the toilets. Big night for me.
- `ded_l_hargreaves.json:root.hub[4].b`: Oh, hi! Sorry, I was miles away. Footnotes.
- `ded_l_hargreaves.json:root.hargreaves_talk_thesis`: Coastal folklore! Drowned bells, sea brides, things that knock on harbour doors at night. Three years of it.
- `ded_l_hargreaves.json:root.hargreaves_talk_thesis`: My supervisor says I'm too enthusiastic. I say she's not enthusiastic enough.
- `ded_l_hargreaves.json:root.hargreaves_talk_joining`: The library! They have things the university doesn't. Restricted things. With actual locks.
- `ded_l_hargreaves.json:root.hargreaves_talk_joining`: Also my cat sits on my keyboard at home, so I come here to type.
- `ded_l_hargreaves.json:root.hargreaves_talk_lodge`: It's gorgeous. And creepy. I went looking for the loo earlier and ended up somewhere very cold.
- `ded_l_hargreaves.json:root.hargreaves_talk_lodge` [delivery]: I took a photo. Then I ran. Very scholarly of me.
- `ded_l_hargreaves.json:root.hargreaves_show[9].b` [delivery]: I suppose so. Just don't touch, okay?
- `ded_l_hargreaves.json:root.hargreaves_show`: It's only a copy, not the real thing. Please don't tell anyone where I copied it.
- `ded_l_hargreaves.json:root.hargreaves_show_refused` [delivery]: No. Not after that.
- `ded_l_hargreaves.json:root.hargreaves_gossip`: Ravi's DeepOne. He told me himself when I asked who moderates.
- `ded_l_hargreaves.json:root.hargreaves_gossip`: I'd assumed DeepOne was some ancient professor. Turns out it's a man with a band T-shirt.
- `ded_l_hargreaves.json:root.hargreaves_bag`: My tote? Sorry, it's a mess and it's private.
- `ded_l_hargreaves.json:root.hargreaves_favour_ask`: Actually, yes. Siobhan took my notebook of transcriptions and left it with Gwen in the cloakroom.
- `ded_l_hargreaves.json:root.hargreaves_favour_ask`: Could you get it back for me? Three weeks of work, and I'm too embarrassed to ask Gwen.
- `ded_l_hargreaves.json:root.hargreaves_favour_give`: You absolute star. My transcriptions! Okay, I owe you.
- `ded_l_hargreaves.json:root.hargreaves_favour_give`: And this is for luck, my grandmother's charm. It's only a keepsake, but it's my favourite.
- `ded_l_hargreaves.json:root.hargreaves_worry`: Siobhan thinks I'm a troublemaker. She caught me at the copier with something I shouldn't have had.
- `ded_l_hargreaves.json:root.hargreaves_worry`: If she asks, could you tell her I'm a proper researcher? I really am.
- `ded_l_hargreaves.json:root.hargreaves_trust_go[9].b`: Thank you! Honestly. I'll put you in my acknowledgements. Page one.
- `ded_l_hargreaves.json:root.hargreaves_trust_go[10].b` [delivery]: Thank you. That's exactly what I needed tonight.
- `ded_l_hargreaves.json:root.hargreaves_trust_go[11].b`: Thank you so much.
- `ded_l_hargreaves.json:root.hargreaves_not_yet`: That's fine! I'm used to waiting. Peer review takes years.
- `ded_l_hargreaves.json:root.hargreaves_accuse_off` [delivery]: What I am? A PhD student. Is that bad?
- `ded_l_hargreaves.json:root.hargreaves_accuse_go[9].b` [delivery]: Oh. Well done. You'd have made a good folklorist. It won't matter.
- `ded_l_hargreaves.json:root.hargreaves_accuse_go[10].b` [delivery]: What? I study cults, I'm not in one! I can't believe this.
- `ded_l_hargreaves.json:root.hargreaves_accuse_go[11].b`: I don't want to talk to you any more.
- `ded_l_hargreaves.json:root.hargreaves_accuse_go`: Please just leave me alone.
- `ded_l_hargreaves.json:root.hargreaves_leave`: Bye! If you find the toilets, leave a trail of breadcrumbs.
- `ded_l_hargreaves.json:root.caught_bag[10].b` [delivery]: Um, that's my tote! Please don't. There's nothing in it, I mean there's a lot in it, but it's mine!
- `ded_l_hargreaves.json:root.caught_bag[11].b` [delivery]: Please stop. I'll have to tell someone if you don't.
- `npc.bark`: Um, that's my phone. Could you not?
- `npc.bark`: Um, that's my tote you're next to. Could you not?
- `npc.bark`: Oh, that's for the signing table! I'll take it through.
- `npc.bark`: Scanned! A signed first edition, imagine!

### Handler (phone text thread) (`ded_l_handler`): 88 lines

- `ded_l_handler.json:root.brief_call[0][0].b`: You rang back. Good. The tide bell rang at 21:13, and my sensor saw the vestry door open.
- `ded_l_handler.json:root.brief_call[0][1].b`: Took your time. The tide bell didn't: it rang at 21:13, and my sensor saw the vestry door open.
- `ded_l_handler.json:root.brief_call[0][2].b`: The tide bell rang at 21:13. The same minute, my sensor saw the vestry door open.
- `ded_l_handler.json:root.brief_call[0].c-0`: That's what you're for.
- `ded_l_handler.json:root.brief_call[0].c-1`: Cultists, a rising tide and a bar. I've had worse evenings.
- `ded_l_handler.json:root.brief_call[0].g-0`: As far as the lodge knows, you're a hopeful new member.
- `ded_l_handler.json:root.brief_call[0].g-0`: Five members are under suspicion. The case board on the foyer wall has their profiles: what marks a cultist of the circle.
- `ded_l_handler.json:root.brief_call[0].g-0`: To name someone, say it to their face, or report them to me. Nothing else counts.
- `ded_l_handler.json:root.brief_call[0].g-0` [delivery]: The tide's coming in slowly on its own, and the circle's rite rides it. Every wrong name brings it in fast.
- `ded_l_handler.json:root.brief_call[0].g-0`: Start at the board. Mark it all you like. Marks are only notes.
- `ded_l_handler.json:root.start`: The tide's coming in slowly on its own, and the circle's rite rides it. Every wrong name brings it in fast.
- `ded_l_handler.json:root.hub[11].b[9].b`: Every member has a verdict.
- `ded_l_handler.json:root.hub[11].b[10].b`: Nobody's named yet.
- `ded_l_handler.json:root.hub[11].b[11].b`: Some faces on the board still have no verdict.
- `ded_l_handler.json:root.hub[11].b[19].b`: Marks on the board are only notes. Only what you say to someone, or report to me, counts.
- `ded_l_handler.json:root.hub[20].b[10].b`: The rite's begun, and the water's as high as it goes. Name anyone you still mean to, then go below.
- `ded_l_handler.json:root.hub[20].b[11].b`: The rite's begun. Every member has a verdict, so nothing up here can change now. Go below when you're ready.
- `ded_l_handler.json:root.hub[37].b`: I see someone's put you to work. Careful whom you oblige.
- `ded_l_handler.json:root.hub[37].b`: Every favour you do the circle's people buys them company below: more robes waiting when the tide turns.
- `ded_l_handler.json:root.hub_wait`: Fine. I'll be here. Not panicking.
- `ded_l_handler.json:root.tips[0].s0`: Start by talking. Ask members about themselves first. Once they're chatting, they'll tell you about each other.
- `ded_l_handler.json:root.tips[0].s0`: Kwame and Gwen see everything. Barmen and stewards always do.
- `ded_l_handler.json:root.tips[0].s1`: The catalogue PC in the library has the forum. Who posts, and under what name.
- `ded_l_handler.json:root.tips[0].s1`: Ask people to show you things. What you see counts. What they claim doesn't.
- `ded_l_handler.json:root.tips[0].s2`: Bags, phones and the secretary's office hold the rest. Each takes a little work.
- `ded_l_handler.json:root.tips[0].s2`: Read the profiles on the board closely. Some signs are shared, so check exactly what each profile asks for.
- `ded_l_handler.json:root.tips[0].s3`: Members will ask favours. A favour earns you a tip or a tool, never an answer about them.
- `ded_l_handler.json:root.tips[0].s3`: Don't do one for anyone you haven't cleared. Help one of the circle, and you've helped the rite.
- `ded_l_handler.json:root.tips[0].s3`: Hold each of them up against the profiles. What you've seen beats what you've heard. That's all my wisdom.
- `ded_l_handler.json:root.tool_bags_text`: Luggage locks. Your picks will do, but not with the owner sat there.
- `ded_l_handler.json:root.tool_bags_text`: Leave something of theirs well inside their room, not in a doorway, and step back. They'll put it away, and then it's gone.
- `ded_l_handler.json:root.tool_bags_text`: Gwen and Kwame keep lost property if you need another go. Or put Kwame's fridge food near them for a quick minute.
- `ded_l_handler.json:root.tool_devices_text`: Phones want a PIN, and people use dates: a birthday, an anniversary, a day that matters to them. Day, then month.
- `ded_l_handler.json:root.tool_devices_text`: The print kit shows which keys get pressed.
- `ded_l_handler.json:root.tool_devices_text`: For a machine, your keylogger clips behind the keyboard while the owner's away, and catches the password when they come back.
- `ded_l_handler.json:root.tool_raffle_text`: A raffle card with a code on it. Leave one well inside a member's room, not in a doorway.
- `ded_l_handler.json:root.tool_raffle_text`: They'll take it to the drum, scan it and sign in. Your capture log does the rest.
- `ded_l_handler.json:root.tool_vestry_text`: The vestry reader wants a print. Your kit lifts one from a glass or a cup. Somebody enrolled has to have touched it.
- `ded_l_handler.json:root.tool_office_text`: The office takes a staff card. There's a spare in the key safe. The safe wants a code. Siobhan set it.
- `ded_l_handler.json:root.tool_office_text`: People do tell callers things. Contractors leave their names on everything. Try the notice board.
- `ded_l_handler.json:root.plain_read`: Plainly, then. Sworn: anyone carrying the Drowned Star sigil. That one sign is the whole test.
- `ded_l_handler.json:root.plain_read`: Scribe: the DeepOne handle and a Codex leaf, or a copy of one. Both. The handle on its own proves nothing.
- `ded_l_handler.json:root.plain_read`: Tidemarked: the wave tattoo and the vestry door at 21:13. Both again. One without the other proves nothing.
- `ded_l_handler.json:root.plain_read`: I've starred the circle's signs on your board. A star is a sign, not a verdict.
- `ded_l_handler.json:root.name_menu[0]`: Who?
- `ded_l_handler.json:root.name_not_yet`: Sensible. The circle isn't going anywhere. Well. It is, but slowly.
- `ded_l_handler.json:root.report_quayle[0]`: Report Prof. Harriet Quayle as a cultist? I'll act on it.
- `ded_l_handler.json:root.report_quayle[0].c-1`: Done. Someone will have a quiet word with her.
- `ded_l_handler.json:root.report_quayle[0].c-1[13].b`: That's one of them: Harriet Quayle. One fewer voice at the rite.
- `ded_l_handler.json:root.report_quayle[0].c-1[14].b[9].b`: That's a wrong one. Harriet Quayle was never theirs. The tide's at the top now, and the circle has heard.
- `ded_l_handler.json:root.report_quayle[0].c-1[14].b[10].b`: That's a wrong one. Harriet Quayle was never theirs, and they'll have heard. Watch the tide.
- `ded_l_handler.json:root.report_quayle[0].c-1[14].b[20].b`: There's no getting every call right now. The rest still count.
- `ded_l_handler.json:root.report_menon[0]`: Report Ravi Menon as a cultist? I'll act on it.
- `ded_l_handler.json:root.report_menon[0].c-1`: Done. Someone will have a quiet word with him.
- `ded_l_handler.json:root.report_menon[0].c-1[13].b`: That's one of them: Ravi Menon. One fewer voice at the rite.
- `ded_l_handler.json:root.report_menon[0].c-1[14].b[9].b`: That's a wrong one. Ravi Menon was never theirs. The tide's at the top now, and the circle has heard.
- `ded_l_handler.json:root.report_menon[0].c-1[14].b[10].b`: That's a wrong one. Ravi Menon was never theirs, and they'll have heard. Watch the tide.
- `ded_l_handler.json:root.report_oduya[0]`: Report Delphine Oduya as a cultist? I'll act on it.
- `ded_l_handler.json:root.report_oduya[0].c-1[13].b`: That's one of them: Delphine Oduya. One fewer voice at the rite.
- `ded_l_handler.json:root.report_oduya[0].c-1[14].b[9].b`: That's a wrong one. Delphine Oduya was never theirs. The tide's at the top now, and the circle has heard.
- `ded_l_handler.json:root.report_oduya[0].c-1[14].b[10].b`: That's a wrong one. Delphine Oduya was never theirs, and they'll have heard. Watch the tide.
- `ded_l_handler.json:root.report_wrona[0]`: Report Tomasz Wrona as a cultist? I'll act on it.
- `ded_l_handler.json:root.report_wrona[0].c-1[13].b`: That's one of them: Tomasz Wrona. One fewer voice at the rite.
- `ded_l_handler.json:root.report_wrona[0].c-1[14].b[9].b`: That's a wrong one. Tomasz Wrona was never theirs. The tide's at the top now, and the circle has heard.
- `ded_l_handler.json:root.report_wrona[0].c-1[14].b[10].b`: That's a wrong one. Tomasz Wrona was never theirs, and they'll have heard. Watch the tide.
- `ded_l_handler.json:root.report_hargreaves[0]`: Report Mei Lin Hargreaves as a cultist? I'll act on it.
- `ded_l_handler.json:root.report_hargreaves[0].c-1[13].b`: That's one of them: Mei Lin Hargreaves. One fewer voice at the rite.
- `ded_l_handler.json:root.report_hargreaves[0].c-1[14].b[9].b`: That's a wrong one. Mei Lin Hargreaves was never theirs. The tide's at the top now, and the circle has heard.
- `ded_l_handler.json:root.report_hargreaves[0].c-1[14].b[10].b`: That's a wrong one. Mei Lin Hargreaves was never theirs, and they'll have heard. Watch the tide.
- `ded_l_handler.json:root.sigil`: A Drowned Star, in a members' lodge. Whoever carries one has made their choice.
- `ded_l_handler.json:root.sigil`: Check it against the board, then tell me what you want done.
- `ded_l_handler.json:root.sigil_choice[0].c-0`: Watching, then. Whoever carries it still needs naming before you go below.
- `ded_l_handler.json:root.sigil_confront[0]`: Name her to her face? It can't be taken back.
- `ded_l_handler.json:root.sigil_confront[0].c-1`: Then it's said, in your name. She knows we know.
- `ded_l_handler.json:root.sigil_take[0]`: Have her stopped at the vestry? It counts as naming her.
- `ded_l_handler.json:root.sigil_take[0].c-1`: Consider it done. She won't reach the water with it.
- `ded_l_handler.json:root.sigil_again`: Your call, then.
- `ded_l_handler.json:root.close_check[0][7].b`: Name someone first. Anyone you leave alone tonight stands where they stand.
- `ded_l_handler.json:root.close_check[0]`: Once you go below, there's no coming back up to ask questions. Any of the circle you haven't named will be down there.
- `ded_l_handler.json:root.close_check[0][16].b`: Some faces on the board still have no verdict. Leaving someone alone can be the right call.
- `ded_l_handler.json:root.close_check[0].c-0[4].b`: Take it. Nothing up here can change now, and the rite isn't going anywhere.
- `ded_l_handler.json:root.close_check[0].c-0[5].b`: Take it. Nothing you find now changes a call. The tide's still coming in, mind.
- `ded_l_handler.json:root.close_check[0].c-1`: Go on, then. The tide can't rise any further. It'll wait for you.
- `ded_l_handler.json:root.close_check[0].c-2`: Take your time. The tide is taking its.
- `ded_l_handler.json:root.go_below[3].b`: Tomasz's sea door will open too: you could come at them from behind.
- `ded_l_handler.json:root.go_below`: Your case file will open on my debrief. When you've read it, the way down will open.
- `ded_l_handler.json:root.after_close`: The case is closed. Go below and shut the tide gate. I'll be here, unimpressed.
- `ded_l_handler.json:root.signing_off`: Night. Mind the water. It's wetter than it looks.

### Hostiles: Dreamer (ded_l_foes) (`ded_l_manifest_dim`): 4 lines

- `ded_l_foes.json:root.dim`: ...too few...
- `ded_l_foes.json:root.waking`: ...who is awake...
- `ded_l_foes.json:root.risen`: ...here...
- `ded_l_foes.json:root.stands`: ...I am here.

### Hostiles: robed figure (`ded_l_robed_figure_1`): 2 lines

- `ded_l_foes.json:root.figure`: Hush. We are counting.
- `ded_l_foes.json:root.backfire`: You gave it back to us. Thank you.

### Hostiles: robed doorman (`ded_l_robed_doorman_1`): 1 lines

- `ded_l_foes.json:root.doorman`: Members only below. You are not on the list.

## Cached clips whose text no longer exists (prune list)

None. `tts_cache/eh_lodge/` does not exist, so there is nothing to prune for this mission.

## Regenerate this list

`TMPDIR=/data/tmp` and Node 22 on PATH, then `bin/rails runner /data/tmp/scratch/lodge-tts/list_lines.rb` (writes `/data/tmp/scratch/lodge-tts/lines.json`). Re-run after the dialogue freeze, because each edit changes the set.
