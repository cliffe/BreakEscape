# Lure judge port: review R1

Reviews `missions/LURE_JUDGE_PORT.md` (d5972610d), the plan for owner pick `lodge_lures_mailbox: b`
(OWNER_ANSWERS_2026-12-03b.md:25). Written 3 Dec 2026. I checked the claims against the code on build/deduction and ran a
read-only DL8 probe on the lodge (`/data/tmp/scratch/lure_r1/probe.rb`, which uses the validator's own `opening` and `EVAL`).

## Verdict: GO with changes

The plan's central correction is right: no server lure judge exists. `evaluateMessage` (phish-rules.js:486) judges in the
browser. `record_phish_send!` (capture_proofs.rb:489) judges only whether a kit's landing page was built, and its header says
it "judges NO message". The design direction is sound: a small Ruby judge, opt-in, a new route, and a server-written grant.
Two gaps would ship a forgeable route that can decide Oduya, though, and one instruction would break the lodge's ink. Fix
LJ-01 to LJ-04 in the plan before building.

## Claims checked

| Plan claim | Code | Result |
|---|---|---|
| The judge is client code: open check plus FACTOR_ORDER, `landed = open && no required fail` | phish-rules.js:37, 486-549 | True |
| `send_phish!` judges kits; `valid_send_message?` only bounds the body | capture_proofs.rb:489-560, about 566 | True |
| Two lodge targets, both `requiredFactors: [pretextRelevant]`, collector gated on `oduya_address` | erb:4868-5030 | True. Both also have `primedFor.trusts: ["*"]` (see LJ-06) |
| Mailboxes open on `acct_lodge_*` via `onEarn` on the where cells | erb:4521-4522, 4646, 4656 | True. Those globals are already server-owned through `deduction_global_names_in` |
| The lures open nothing today | erb:4943, 5026 | True. The landed globals feed only the debrief (3297), Siobhan's aside (5466, 5477) and five ink lines |
| The server already receives what a pretext judge needs | `valid_send_message?` | Partly. It gets the slots and templates, but not proof that the player holds the facts behind them (LJ-01) |
| "the 15 other scenarios with phishTargets" | 27 scenarios carry `phishTargets` | Wrong count: 26 others, 11 shipped and 15 test fixtures (LJ-09) |
| Client files: `se-phish-send-client.js`, `mail-runner.js` | The landing global is set by `mail-bridge.js` `outcomeGlobalFor` (551-567); the send post is in `mail-client-minigame.js`:890-905 | Wrong files (LJ-04) |

## Findings

**LJ-01 (critical, cheat resistance): the server has nothing to check the intel gate against.** Plan choice 6 says the server
re-checks `requiresIntelToAttempt`, but the server never learns about `oduya_address`. A client trigger grants it (t_lodge_19,
erb:6097-6121) when the player picks up the membership roll (`lodge_item_28`, inside Siobhan's locked PC in lodge_office).
`earned_fact_ids` (earned_facts.rb:19) covers only flag-station items, start items, served feed posts and deduction cells.
Plain pickups call `add_inventory_item!` without `fact_source`, and the only `fact_source: true` call is
games_controller.rb:4706. The slot values have the same gap: `lodge_forum_hosting` and `lodge_antiquarian_stock` are
`provides` of `lodge_forum_host` and `lodge_oduya_trade`, which are granted by mail highlights that the server does not record.

The forge chain: a tampered `lure_send` naming the collector target with `stock: lodge_antiquarian_stock` lands. That sets
`acct_lodge_oduya`, `found_mail_for_client` serves `lodge_o_cover`, and `found_mail_claim_ok?` accepts a mail claim for
`lodge_oduya_have_1`. My probe shows that with the opening facts, this one cell makes Oduya guilty. That would be F-002
reopened by forgery. **Change:** add a server-held-intel check, `LureJudge.server_holds?(game, fact)`. A fact counts as held
when:
- it is in `earned_fact_ids`; or
- an `item_picked_up` trigger that grants it names an item that is in the server inventory; or
- a seeded message whose highlight grants it sits in a mailbox the player has reached. Use the positive half of
  `found_mail_claim_ok?`, which returns true when no seed grants the fact, so do not call it as is.

Every `requiresIntelToAttempt` fact must pass this check. So must every distinctive slot value that the landing counts: the
value has to be in a held fact's `provides` or in the chosen template's `implies`. Before relying on the second route, check
that a pickup from a locked container is server-validated.

**LJ-02 (major, would break the lodge): do not add the landed globals to `SERVER_OWNED_GLOBAL_NAMES`.** The plan says to make
`lodge_lure_*_landed` server-owned "as `server_deduction_global_names` / `SERVER_OWNED_GLOBAL_NAMES` do". That constant also
drives `client_visible_global?` (game.rb:250) and carry_over.rb:120/230. Adding to it hides the global from the client, which
silences the debrief line, Siobhan's aside and all five ink lines. **Change:** derive a per-scenario list, the
`outcome.setGlobal` names of opted-in targets, and add it only to `server_owned_global_name?` (game.rb:207-212), memoised like
`server_deduction_global_names`.

**LJ-03 (major, DL8): the walk only tracks cells, so "teach DL8 that a lure is a route" means a new pass.**
`onearn_mail_facts` (deduction.rb:2279) follows `onEarn` to `unlockedBy` for cells. The lures' prerequisites are non-cell
intel facts that `routes_of` does not know, so the probe shows `routes=[]` for all three. **Change:** add a conservative
opening-intel pass. Mail highlights in a mailbox of a `given` account whose terminal sits in an opening room count as held, and
so do trigger grants on items in containers that are open in the opening rooms. A lure counts as landable whenever its intel
and at least `minDistinct` providers are held: the walk assumes the player picks the right pretext. A landable lure then opens
the `outcome.serverGrant` mailbox, and its highlights join `held`. Probe results on today's lodge data:
- Opening rooms: foyer, hall, bar, terrace, library. Baseline: Wrona and Hargreaves clear, 0 guilty.
- Forum lure: reachable from the foyer (guest PC, ungated guest notice). Menon's mailbox grants only `lodge_menon_online`,
  which is already an opening fact, so DL8 is unchanged.
- Collector lure: not reachable, because `oduya_address` is only in lodge_office. If it were, Oduya would be guilty.

The office gate is therefore load-bearing. The new pass is what keeps a later data move, for example a second roll in the bar,
from quietly regressing F-002.

**LJ-04 (major, plan accuracy and UX): client wiring.**
- The plan names the wrong client files. The landing global comes from `mail-bridge.js` `outcomeGlobalFor`, and the post goes
  in `mail-client-minigame.js` beside the Route 2 block (890-905). Use a new `systems/se-lure-send-client.js`. Do not overload
  `se-phish-send-client.js`, whose queue is keyed by `targetId/kitId`.
- The payoff is invisible as the plan stands. `_loadFoundMail` (mail-client-minigame.js:211) runs only when the client opens,
  so a lure that lands while the guest PC is open shows no new account until the player reopens it. On a landed answer, clear
  the `_foundMailAsked` key and call `_loadFoundMail`, so the mailbox appears in the same terminal.

**LJ-05 (decision 1, mailbox): agree, open it.** The grant writes `acct_lodge_menon` and `acct_lodge_oduya`, which are already
server-owned through `onEarn`, so the sync cannot forge them. Author the grant as a target-level `outcome.serverGrant` list
(`set_global` only). The validator accepts only keys that are server-owned or are the target's own landed global. Write with
`set_global` plus `record_server_global_writes` so the answer carries it. Do not route it through `run_on_earn!`, which is
keyed by cell and lives in deduction_case.rb, a file the icon board's B2 packet owns. Mirror one guard from `run_on_earn!`:
grant nothing when the target person's suspect is knocked out. Note that the collector lure ignores the door controller's fade
(`closedBy: deduction_faded_lodge_oduya_where`). It is a second system, not the faded route, so I accept it.

**LJ-06 (decision 2, scope): agree with the subset, but make it narrower.** Both lodge targets have `trusts: ["*"]`, so
`judgeSender` passes at once (phish-rules.js:248) and the open check never reaches the topic branch. Limit the Ruby judge to
targets that have all of: `trusts` exactly `["*"]`, `requiredFactors` exactly `["pretextRelevant"]`, no `factors` array, no
`outcome.byChoice`, no `expectedLink` or `expectedAttachment`, and no executable payload. Under those limits the judge is
`judgePretext` (phish-rules.js:340-351) plus LJ-01's held checks, about 40 lines. Make any other shape on an opted-in target
a validator error. Drop the plan's "open via topic and via sender" unit cases; under these limits that code is dead.

**LJ-07 (decision 3, parity): agree, with one trap.** `requiresTemplate` only filters which subjects the composer offers
(mail-composer.js:931); `evaluateMessage` does not judge it. The subject "A note" has no `requiresTemplate`, so in the client
"A note" plus the hosting pretext lands. If the server enforces `requiresTemplate`, it disagrees with the client, and changing
the client would touch 26 scenarios. **Change:** the server bounds `subject` to the target's authored ids and does not judge
it. Parity uses one JSON fixture set read by a Ruby test and a `bin/test-js` test, following phish_score_parity_test.rb.

**LJ-08 (decisions 4 to 6): agree.**
- Opt-in: make it per target (`serverJudge: true` on the phishTarget) rather than a social-wide key. That is narrower, and
  other targets in the same scenario stay purely client-judged.
- Route: a new `POST se/lure_send`. Branching `send_phish!` would break its documented "judges NO message" contract and its
  kit-keyed store and retry semantics.
- Replay and abuse:
  - Reuse `valid_send_message?` for hygiene.
  - Store sends in `seLureSends[targetId]`; the first landing wins and a later send cannot un-land it.
  - Keep a server attempt counter capped at about 20 per target. It limits request floods and is not a game penalty; the
    client's `phish_*_attempts` globals stay cosmetic.
  - Refuse the route once the mission has concluded (the "case closed" end state).
  - Add the route to both controller lists at games_controller.rb:38 and :123.

**LJ-09 (minor): the blast radius.** The count is 26 other scenarios, not 15. With a per-target opt-in, the server change is
inert for them, but the `mail-bridge.js` change must check `target.serverJudge` before it stops the client write. Run the
whole `social-mail-*` and `social-phish-*` JS suites, plus the validator over the corpus.

**LJ-10 (minor, timing): the server answer arrives before the reply.** The targets set `emailReplyDelay: 5`, so the server
answer comes back before the auto-reply. Apply `serverGlobals` at once, but hold the "mailbox open" toast and the
found-mail refresh until the reply is delivered, so the order reads: reply, then access.

**LJ-11 (fun): yes, it adds to the lodge, and it is not redundant in kind.**
- Today the forum ask reads "sign in on the host's page with your forum login" and the reply confirms it, yet the player gains
  nothing. The debrief even says "what would have stopped the forum lure: MFA". The port pays off a promise the game already
  makes, and it teaches the episode's core lesson: a landed phish is account access.
- **Forum lure:** an early win from the foyer. Menon's mailbox has the vestry reader enrolment (prints: Quayle, Menon, Doyle)
  and the DeepOne digest. Check the dungeon graph to confirm that knowing the enrolled prints early skips no lock stage. The
  print itself is still the mug in the office, so I expect it does not.
- **Collector lure:** it opens the same mailbox as the door controller in the same room, so its value is a second system
  (social engineering against forensics), not a new place.
- Net: a modest gain that justifies the packet mainly as the payoff beat. Do not add more content to the mailboxes for it.

## Simplest safe build

- **Judge.** A per-target `serverJudge` opt-in. A Ruby `LureJudge` that implements only `judgePretext` for the LJ-06 shape,
  plus `server_holds?` (LJ-01) for the intel gate and the counted slot values.
- **Route.** A new `se/lure_send` that stores `seLureSends` and writes the target's landed global plus `outcome.serverGrant`
  through `record_server_global_writes`.
- **Ownership.** The landed global becomes server-owned through a per-scenario list (LJ-02).
- **Client.** It posts, applies the answer, refreshes found mail, and stops its own landed write only for opted-in targets.
- **Validator.** DL8 gets the opening-intel pass (LJ-03); mail.rb gets the shape rule and the "server-verifiable intel" rule.
- **Lodge.** The lodge opts in both targets last.

The plan's "mailbox opens behind the intel gate" stays. The full seven-factor port does not happen.

## Build packets and file ownership

| Packet | Owns | Needs |
|---|---|---|
| **LJ-A** Judge and parity | new `lib/break_escape/lure_judge.rb`, new `test/lib/break_escape/lure_judge_test.rb`, new shared fixtures `test/fixtures/files/lure_parity/*.json`, new `test/js/lure-judge-parity.test.mjs` | none |
| **LJ-B** Server route and state | new `app/models/break_escape/lure_sends.rb` (concern), `app/models/break_escape/game.rb` (include the concern; landed names in `server_owned_global_name?` only), `app/controllers/break_escape/games_controller.rb` (action plus lines 38 and 123), `config/routes.rb`, model and controller tests. `capture_proofs.rb` is read-only (call `valid_send_message?`); make it public only if needed, as a one-line change | LJ-A |
| **LJ-C** Client | new `systems/se-lure-send-client.js`, `minigames/mail-client/mail-client-minigame.js` (post and found-mail refresh), `minigames/mail-client/mail-bridge.js` (skip the landed write when `serverJudge`), JS tests | LJ-B's answer contract |
| **LJ-D** Validator | `scripts/validate_social/mail.rb` (shape rule, server-verifiable intel and `serverGrant` keys), `scripts/validate_social/deduction.rb` (DL8 opening-intel pass), `test/js/validator-social-mail.test.mjs`, `test/js/validator-social-deduction.test.mjs` | none; it must land before LJ-E |
| **LJ-E** Lodge data, last | `scenarios/eh_lodge/scenario.json.erb` (`serverJudge` and `outcome.serverGrant` on both targets), staged by hunk; one paragraph in `README_scenario_design.md` | LJ-B, LJ-C, LJ-D |
| **LJ-F** Live proof | report file only (Haiku plays; the brief gives the port) | all |

LJ-A and LJ-D run in parallel. After that, LJ-B runs, then LJ-C, then LJ-E, then LJ-F.

**Conflicts.**
- The lodge erb is dirty in the tree right now (uncommitted `scenarios/eh_lodge/scenario.json.erb`, with npc-hostile work
  beside it). Other agents are editing it, and the icon board's C packet for the lodge also edits the erb and its ink. LJ-E
  goes last, adds one small hunk at erb about 4868-5030, stages by hunk, and does not run while a C packet holds the file.
- The icon board's B2 owns `scripts/validate_scenario.rb`, `scripts/scenario-schema.json` and `deduction_case.rb`. This plan
  touches none of them: the validator work is in `validate_social/*.rb`, the schema does not cover `phishTargets`, and the
  grant is not routed through `run_on_earn!`.
- `game.rb` and `games_controller.rb` are hot shared files. Queue LJ-B through SHARED_FILE_QUEUE.md.

**Proof.**
- Validator at 0 errors on eh_lodge and the corpus.
- DL8 re-walk reports 0 guilty from the opening rooms, with the forum lure counted as landable from the foyer.
- A negative fixture: an `oduya_address` route in an opening room makes DL8 fail.
- Tampered-send model test: the collector send without the roll in inventory is refused, and a sync write of
  `lodge_lure_*_landed` is dropped.
- The live steps from the plan, plus the mailbox appearing without reopening the guest PC.

## Owner questions

1. **The forum lure can open Menon's mailbox from the first room (it needs only the guest PC and the hosting notice). Is that
   early win acceptable?** *Recommend yes.* It holds nothing that decides a member, and DL8 confirms 0 guilty. It gives the
   player a quick, visible payoff for the episode's main skill.
2. **When a lure lands, should the game say so ("Ravi signed in on your page. His mailbox is now on the guest PC.")?**
   *Recommend yes*, as one toast after the auto-reply. Without it, a new account that appears quietly is easy to miss, and
   the beat is the point of the packet.
