# Lure judge port (packet plan), rev 2

Status: PLAN, rev 2 (3 Dec 2026). Applies every finding of `reviews/LURE_JUDGE_R1.md` (LJ-01 to LJ-11). Owner pick
`lodge_lures_mailbox: b` ("port the server lure judge as its own packet", OWNER_ANSWERS_2026-12-03b.md:25); the old LODGE_FIX_PLAN Q2.
Rev 1 is in git history (d5972610d).

## What the pick means (and a correction)

There is **no server lure judge to port**. The "server" in the pick is the destination. The judge is client code:
`public/break_escape/js/systems/phish-rules.js` `evaluateMessage(target, message, ctx)` (open check, then `FACTOR_ORDER` factors;
`landed = open.opened && no required factor failed`). The server's `send_phish!` / `record_phish_send!`
(`capture_proofs.rb:489-560`, `POST se/phish_send`) judges only whether a kit's landing page was built and "judges NO message";
`valid_send_message?` only bounds the body. So "port" means: a small Ruby judge, a new route, and a **server-written** result that can open a mailbox.

The rev 1 full-subset idea (open check plus all factors) is replaced by a much narrower judge (decision 2).

## What exists in eh_lodge

- Two `social.phishTargets` (erb about 4866-5035): `lodge_lure_forum` (Menon) and `lodge_lure_collector` (Oduya,
  `requiresIntelToAttempt: ["oduya_address"]`). Both: `primedFor.trusts: ["*"]`, `requiredFactors: ["pretextRelevant"]`, `primedFor.distinctiveValues`
  with `minDistinct: 1`, `interests.topics`, subjects (some with `requiresTemplate`), `emailReplyDelay: 5`, and `outcome.setGlobal`
  (`lodge_lure_forum_landed`, `lodge_lure_collector_landed`; client-written today, read by the debrief, Siobhan's aside and five ink lines).
- Mailboxes `lodge_menon` and `lodge_oduya` open on `acct_lodge_menon` / `acct_lodge_oduya` (`mailClient.accounts[].unlockedBy`). Those globals are
  already server-owned (via `onEarn` on the where cells). The lures open nothing today.
- Facts behind the pretext slots (`lodge_forum_host` provides `lodge_forum_hosting`; `lodge_oduya_trade` provides `lodge_antiquarian_stock`) are granted by
  mail highlights (`lodge_h_hosting`, `lodge_h_collectors`) the server does not record. `oduya_address` is granted by a client trigger (t_lodge_19) on picking
  up `lodge_item_28`.

## Decisions (all review findings applied)

1. **Mailbox opens (LJ-05).** A landed lure grants its mailbox, behind the intel gate. Authored as a target-level `outcome.serverGrant` list of `set_global`
   rows only. The validator accepts only keys that are server-owned, or the target's own landed global. The server writes with `set_global` plus
   `record_server_global_writes` so the answer carries it. It does **not** go through `run_on_earn!` (cell-keyed, in deduction_case.rb, owned by the icon
   board's B2). Mirror one `run_on_earn!` guard: grant nothing while the target person's suspect (that member) is knocked out (KO'd). The collector lure
   ignores the door controller's fade (`closedBy`); it is a second system, accepted.
2. **Judge scope (LJ-06): about 40 lines.** `LureJudge` implements only `judgePretext` (phish-rules.js:340-351) plus `server_holds?` (LJ-01). It judges a
   target only if it has all of: `primedFor.trusts` exactly `["*"]`, `requiredFactors` exactly `["pretextRelevant"]`, no `factors` array, no
   `outcome.byChoice`, no `expectedLink`/`expectedAttachment`, no executable payload. **Any other shape on a `serverJudge: true` target is a validator
   error** (LJ-D). The rev 1 unit cases "open via topic and via sender" are dropped: under this shape that code is dead (trusts `*` passes the sender at
   once, phish-rules.js:248).
3. **Server-held intel, `server_holds?` (LJ-01, critical).** The server cannot check `requiresIntelToAttempt` against the client's word. A fact counts as
   held when ANY of:
   - it is in `earned_fact_ids`; or
   - an `item_picked_up` trigger whose actions `grant_fact` it names an item that is in the **server inventory**; or
   - a **reached** mailbox (`found_mailbox_reached?`) holds a seeded message whose highlight `grants` it. This uses the positive half of
     `found_mail_claim_ok?` only. That method returns true when no seed grants the fact, so it is NOT called as is.
   It is applied to (a) every `requiresIntelToAttempt` fact, and (b) every distinctive slot value the landing counts: the value must be in a held fact's
   `provides`, or in the chosen template's `implies`. Before relying on the pickup route, confirm a pickup from a locked container is server-validated
   (checked in LJ-B).
4. **Server-owned landed globals (LJ-02, major).** `SERVER_OWNED_GLOBAL_NAMES` is **not touched** (it also drives `client_visible_global?`, game.rb:250,
   and carry_over.rb:120/230; adding to it would hide the global from the client and silence the debrief, Siobhan's aside and five ink lines). Instead a
   per-scenario, memoised list (the `outcome.setGlobal` names of `serverJudge` targets, like `server_deduction_global_names`) is read **only** by
   `server_owned_global_name?` (game.rb:207-212).
5. **DL8 opening-intel pass (LJ-03, major).** A new cautious pass in `scripts/validate_social/deduction.rb`: mail highlights in a mailbox of a `given`
   account whose terminal is in an opening room count as held, and so do `item_picked_up` trigger grants on items in containers open in the opening rooms.
   A `serverJudge` lure is landable when its `requiresIntelToAttempt` facts and at least `minDistinct` distinctive providers are held (the walk assumes the
   player picks the right pretext). A landable lure opens its `outcome.serverGrant` mailbox, and that mailbox's highlights join `held`. Probe on today's
   lodge: opening rooms foyer, hall, bar, terrace, library; baseline 0 guilty; forum lure landable from the foyer (Menon's mailbox grants only
   `lodge_menon_online`, already an opening fact, so no change); collector lure not landable, because `oduya_address` is only in lodge_office. The office
   gate is load-bearing; the pass stops a later data move from silently regressing F-002. Negative fixture: `oduya_address` reachable from an opening
   room makes DL8 fail.
6. **Client (LJ-04, LJ-10).** The landing global comes from `mail-bridge.js` `outcomeGlobalFor` (551-567), and the send post goes in
   `mail-client-minigame.js` (Route 2 block, 890-905), through a new `systems/se-lure-send-client.js`. `se-phish-send-client.js` is not overloaded (its
   queue is keyed `targetId/kitId`). On a landed answer: apply `serverGlobals` at once, clear the `_foundMailAsked` key and call `_loadFoundMail`
   (mail-client-minigame.js:211) so the mailbox appears in the same terminal. The "mailbox is open" toast ("Ravi signed in on your page. His mailbox is now on
   the guest PC.", owner Q2) and the found-mail refresh are **held until the auto-reply is delivered** (`emailReplyDelay: 5`), so the order reads: reply,
   then access. `mail-bridge.js` stops its own landed write only when `target.serverJudge` is true.
7. **Parity (LJ-07).** `requiresTemplate` is **not enforced** by the server and not judged: the composer only filters offered subjects
   (mail-composer.js:931) and `evaluateMessage` ignores it, so the subject "A note" plus the hosting pretext lands in the client. The server only bounds
   `subject` to the target's authored ids. One shared JSON fixture set is read by a Ruby test and a `bin/test-js` test (pattern of
   `phish_score_parity_test.rb`); the JS side compares against `evaluateMessage` for the narrow target shape.
8. **Opt-in is per target (LJ-08):** `serverJudge: true` on the phishTarget (not a social-wide key), so other targets in the same scenario stay purely
   client-judged.
9. **Route (LJ-08):** a new `POST se/lure_send`, added to both controller lists (games_controller.rb lines 38 and 123). `send_phish!` is not branched
   (its "judges NO message" contract and kit-keyed store stay). Reuse `valid_send_message?` for body hygiene.
10. **Replay and abuse (LJ-08):**
    - Sends are stored in `seLureSends[targetId]`; the first landing wins, and a later send cannot un-land it (replay returns the stored verdict, grants once).
    - A server attempt counter is capped at about 20 per target. It limits request floods; it is not a game penalty (the client's `phish_*_attempts`
      globals stay cosmetic).
    - The route refuses once the mission has ended ("case closed").
    - No grant while that member is KO'd (decision 1).
11. **Blast radius (LJ-09):** **26** other scenarios carry `phishTargets` (27 total; 11 shipped, 15 test fixtures), not 15. With the per-target opt-in the
    server change is inert for them; the `mail-bridge.js` change checks `target.serverJudge` first. Run the whole `social-mail-*` and `social-phish-*` JS suites
    and the validator over the corpus.
12. **Fun (LJ-11):** yes. It pays off a promise the game already makes (the forum ask says "sign in on the host's page", the debrief says MFA would have
    stopped it) and teaches that a landed phish is account access. Forum lure: an early win from the foyer (owner Q1, recommended yes; check the dungeon
    graph that knowing the enrolled prints early skips no lock stage; the print is still the mug in the office). Collector lure: a second system to the
    same mailbox as the door controller. Add no new mailbox content.

## Packets and file ownership

| Packet | Owns | Needs |
|---|---|---|
| **LJ-A** Judge and parity | new `lib/break_escape/lure_judge.rb`, new `test/lib/break_escape/lure_judge_test.rb`, new shared fixtures `test/fixtures/files/lure_parity/*.json`, new `test/js/lure-judge-parity.test.mjs` | none |
| **LJ-B** Server route and state | new `app/models/break_escape/lure_sends.rb` (concern), `app/models/break_escape/game.rb` (include the concern; landed names in `server_owned_global_name?` only), `app/controllers/break_escape/games_controller.rb` (action plus lines 38 and 123), `config/routes.rb`, model and controller tests. `capture_proofs.rb` read-only (call `valid_send_message?`; make it public only if needed, one line) | LJ-A |
| **LJ-C** Client | new `systems/se-lure-send-client.js`, `minigames/mail-client/mail-client-minigame.js` (post, found-mail refresh), `minigames/mail-client/mail-bridge.js` (skip landed write when `serverJudge`), JS tests | LJ-B answer contract |
| **LJ-D** Validator | `scripts/validate_social/mail.rb` (target-shape rule, server-verifiable intel and `serverGrant` keys), `scripts/validate_social/deduction.rb` (DL8 opening-intel pass), `test/js/validator-social-mail.test.mjs`, `test/js/validator-social-deduction.test.mjs` | none; lands before LJ-E |
| **LJ-E** Lodge data, last | `scenarios/eh_lodge/scenario.json.erb` (`serverJudge` and `outcome.serverGrant` on both targets), staged by hunk; one paragraph in `README_scenario_design.md` | LJ-B, LJ-C, LJ-D |
| **LJ-F** Live proof | report file only (Haiku plays; the brief gives the port) | all |

Order: LJ-A and LJ-D in parallel, then LJ-B, then LJ-C, then LJ-E, then LJ-F.

**Conflicts.** The lodge erb is dirty and edited by others, and the icon board's C packet also edits the erb and ink: LJ-E goes last, adds one small hunk
(erb about 4868-5030), stages by hunk, and does not run while a C packet holds the file. The icon board's B2 owns `scripts/validate_scenario.rb`,
`scripts/scenario-schema.json` and `deduction_case.rb`; this plan touches none of them (validator work is in `validate_social/*.rb`; the schema does not
cover `phishTargets`; the grant is not routed through `run_on_earn!`). `game.rb` and `games_controller.rb` are hot shared files: queue LJ-B through
SHARED_FILE_QUEUE.md.

## Tests and proof

- Ruby (LJ-A): judge cases (pretext passes on a distinctive held slot value, fails on a generic one; intel gate; unheld slot value; wrong subject id);
  parity against the shared fixtures. (LJ-B): model test that a landed lure sets the server-owned global and the `acct_` grant once; the collector send
  without the roll in inventory is refused; a sync write of `lodge_lure_*_landed` is dropped; KO'd member gets no grant; attempt cap; replay; refusal
  after the mission ends; controller refusals.
- JS: `lure-judge-parity` (against `evaluateMessage`), `social-phish-rules`, `social-mail-*`, `social-phish-*`, the new client post/apply path, validator
  tests for the shape rule and DL8 pass.
- Validator at 0 errors on eh_lodge and the corpus; DL8 re-walk reports 0 guilty from the opening rooms with the forum lure counted landable; the
  synthetic negative (Oduya's intel reachable from the opening rooms) is flagged.
- Live (LJ-F): forum lure with the hosting pretext from the guest account: reply, then toast, Menon's mailbox appears in the same terminal without
  reopening and without the door log; a wrong pretext misses with the hint and the mailbox stays shut; reload persists; Oduya without `oduya_address`
  cannot attempt; the debrief MFA line and Siobhan's aside still fire from the now server-written global.

## Owner questions (from R1)

1. Is the forum lure opening Menon's mailbox from the first room an acceptable early win? Recommend yes (holds nothing that decides a member; DL8 confirms 0 guilty).
2. Should a landed lure say so with one toast after the auto-reply? Recommend yes (built into decision 6).

## Size

Size M. Not built in this plan pass; LJ-A and LJ-D are built first (parallel), the rest follow.
