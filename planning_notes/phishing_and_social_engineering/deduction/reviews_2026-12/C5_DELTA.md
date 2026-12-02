# C5 delta review (final round)

Reviewer: C5 adversarial delta. Scope: C4 fixes (git diff c1021cc9d HEAD) checked against code.

## Findings

Plan line numbers are `DEDUCTION_IMPLEMENTATION_PLAN.md` at HEAD. Code paths are under `app/`, `lib/` and
`public/break_escape/js/`.

### C5-1 (minor). The faded feed cell's entry still ships through `feed_posts_for_client` (bootstrap `feedPosts` and `POST /friendface_phone`)

- Plan: §5.14 "Earning a cell" l.2847-2856 (C4-5 fix): "`reveal_feed_post!` leaves the post's `fact` entry
  out of its answer ... when the fact is a cell that `earn_cells!` did not earn"; S1 row and §10.3 name
  only `reveal_feed_post!`'s answer; §11 cells bullet l.6767-6774 checks only that answer and the two stores.
- Code: `feed_answer` (social_feed.rb:381-411) builds the `fact: { id, entry }` for three callers, as its own
  comment says ("bootstrap feedPosts, POST /feed_post, POST /friendface_phone"): `reveal_feed_post!` (:105)
  and `feed_posts_for_client` (:167), which feeds the bootstrap's `feedPosts` (games_controller.rb:501) and
  `open_friendface_phone` (social_feed.rb:287). The client's `restore` -> `_add` (social-feed.js:246-276)
  merges any shipped entry into `social.intelFacts` (`mergeFact`), and a click on the post grants it.
  The post's own `post.fact` id also stays in the post slice (`POST_KEYS`).
- Effect: a post served after its cell faded omits the entry on the live answer, but after a reload (or on
  opening the poster's phone) the bootstrap and the phone answer carry the faded cell's entry: an unearned
  cell's text in the page (T10: "no unearned cell"), and the client and server disagree again about what is
  held. Narrow (a feed-post cell plus a tamper fade; no fixture uses a feed-post cell), so minor.
- Fix: put the same case-only omission inside `feed_answer` (or in `feed_posts_for_client` on each item),
  so all three callers agree: in a case, a post whose `fact` is a cell not in `earned` ships with `fact: nil`.
  Add the bootstrap `feedPosts` and the phone answer to the §11 cells bullet. S1 owns `social_feed.rb`.
- Wave 0/1: safe to start (S1 is wave 2+; one sentence in §5.14 and the S1 row).
- **Outcome:** Fixed 2026-12-02: the omission now sits inside `feed_answer` (§5.14 "Files" and "Earning a cell", S1 row, §10.3); the §11 cells bullet checks the live answer, the bootstrap `feedPosts` and the phone answer.

### C5-2 (minor). The new network-answer test names a plant answer's `added` item, which a plant never holds

- Plan: §11 room-data bullet l.6794-6795 (C4-2 fix): "one network answer (a `join` answer's `inventory`,
  and a plant answer's `added` item, holding that declared grant's item)".
- Code: a plant removes the device from the inventory, so its delta's touched ids are the new link item and
  the stored device id (network_access.rb:268-270, :302-304): the link item is in `added`, the device in
  `removed`. Only an unplug puts a held device back (`player_state['inventory'] << device`, :325-326, answer
  :340), so the device then rides `added` through `item_for_answer` (:228).
- Fix: name an unplug answer (`delta: true`) for the `added` case; keep `join` (`delta` false) for the whole
  `inventory` echo. Wave 0/1: safe (S1's test, wave 2).
- **Outcome:** Fixed 2026-12-02: the §11 room-data bullet names an unplug answer's `added` item (`delta: true`); `join` stays for the `inventory` echo.

### C5-3 (minor). The `onEarn` answer checks sit in a model test file

- Plan: §11 `onEarn` bullet l.6775-6783 is filed under `deduction_case_test.rb` (`test/models/...`), and since
  C4-1 it asserts the `serverGlobals` of four controller answers (inventory add, `feed_post`, `submit_flag`,
  flag-lock `/unlock`) and their non-case byte-identity "as at the packet's base hash".
- These need request-level tests; S2 already owns `test/controllers/break_escape/deduction_routes_test.rb`.
  A non-case answer captured "at the base hash" also needs saving before S2's first edit (as T5 does for S1),
  which the bullet does not say.
- Fix: move the four answer assertions to `deduction_routes_test.rb` and say the non-case answers are
  recorded at S2's base hash before its first edit (the `submit_flag` one with a stubbed `on_flag_submit`
  and no VM set, the `/unlock` one through a flag lock whose `submit_flag` returns the permanent failure
  branch, games_controller.rb:1392-1395). Wave 0/1: safe.
- **Outcome:** Fixed 2026-12-02: the four answer checks moved to `deduction_routes_test.rb` (S2); the non-case answers are recorded at S2's starting commit before its first edit, with the `submit_flag` and `/unlock` set-ups named.

### C5-4 (minor). U1 now edits `flag-station-minigame.js` and `api-client.js` but its proof lists no existing tests for them

- Plan: U1 row l.5672 Proof column: "unchanged and green" names only the `forced-minigame-guard.js` tests.
- Code: `grep -rlF 'flag-station-minigame.js' test/js` gives at least 10 files, several reading the source as
  text (`engine-fixes-pass4b`, `escaping-shared-helpers`, `flag-station-grant-fact`, `flag-station-resubmit`,
  `f18-toast-flag-rfid`, ...); 43 files name `api-client.js`.
- Fix: add both greps to U1's "unchanged and green" list, as H2 does for `intel-board-minigame.js`. Wave 0/1:
  safe.
- **Outcome:** Fixed 2026-12-02: U1's proof lists every `test/js` file naming `flag-station-minigame.js` and `api-client.js` (both greps, counts and the named examples), each list in the report.

### C5-5 (minor). Order of the server writes against the reward grant on the two flag answers is unstated

- Plan: §5.14 l.2868-2878 and the U1 hunk: the flag station hands a case answer to `applyServerWrites`
  "after the fetch"; the `/unlock` answer "already reaches it".
- Code: `ApiClient.unlock` applies `serverGlobals` (api-client.js:129-131) *before* it applies the reward
  `grant_fact`s, which wait on an `await import(...)` (:136-140); the station applies rewards through
  `processRewardEvents` (flag-station-minigame.js:~1025). `applyServerWrites` calls `writeGlobal` with
  `openChat: true` (state-sync.js:387), so an `eventMappings` call on an `onEarn` global opens before the
  cell is granted in the browser, and its ink sees `se_intel_<cell>` false.
- Effect: none in the fixtures (A's HaX hub keys on `a_key_sighted`, C3-13), but an author who reads the
  cell in the call's ink gets a false branch on the flag paths only.
- Fix: in the flag-station hunk apply the writes after `processRewardEvents`; for `/unlock`, say in §7
  (authoring) that a call fired by an `onEarn` global reads that global, never `se_intel_<cell>` (or let
  DL32(f) warn on ink reading `se_intel_<cell>` in a knot an `onEarn` mapping opens). Wave 0/1: safe.
- **Outcome:** Fixed 2026-12-02: the flag-station hunk applies the writes after `processRewardEvents`; §5.14 and §7 state that on `/unlock` the global is written before the cell is granted, so a call fired by an `onEarn` global reads that global, never `se_intel_<cell>`.

### C5-6 (minor). S1's Scope column still describes the old `playerInventory` withholding

- Plan: S1 row l.5669 Scope: `withhold_case_ties!` "... and in the public-view step over the payload and the
  `playerInventory` echo"; it names neither `client_inventory`/`item_for_answer` nor the flag-reward item.
  §4.1 l.1025-1035, the Files column and §10.3 now say the public-view step covers the payload only and the
  echo is covered inside `client_inventory`.
- Effect: two descriptions of where the echo is withheld in one row; harmless if done twice (the step is
  idempotent), but the builder reads Scope first.
- Fix: replace the clause with "inside `Game#client_inventory` and `Game#item_for_answer`, and on the
  flag-reward `give_item` answer's item in a case". Wave 0/1: safe.
- **Outcome:** Fixed 2026-12-02: S1's Scope column now says the echo is withheld inside `Game#client_inventory` and `Game#item_for_answer` and on the flag-reward item, and the public-view step covers the payload only.

### Checked and sound (no finding)

- **C4-1, server.** `process_flag_rewards` has exactly the two callers named: the `/unlock` object branch
  (games_controller.rb:1399, answer rendered at :1418) and `submit_flag` (:2556, answer :2586); the hint-only
  and wrong-station early returns (:2500, :2530) earn nothing. `server_write_record` is per request
  (game.rb:217-219) and `add_server_writes_to_answer!` adds keys only when something was written
  (game.rb:256-268), and the call is case-only, so non-case answers stay byte-identical. In a case the two
  answers will also carry writes that are not the deduction's (a flag-completed task's
  `onComplete.setGlobal`, recorded by `apply_task_set_globals!`, game.rb:7734); the client applies those with
  the same values it writes itself, and the door answer already does the same, so this is benign.
  `submit_flag` and `unlock` are on `with_game_lock` (:116-118). The flag-not-recorded rollback (:1385-1391)
  runs before the rewards, so no earn is rolled back under a write record.
- **C4-1, client.** P10-S2 owns the server half and P10-U1 the browser half in the S2 row, the U1 row
  (scope and files), §5.14 Files and §10.3 (games_controller and the new `flag-station-minigame.js` row);
  consistent. The station's fetch is :844 as cited; the `/unlock` answer reaches `applyServerWrites` through
  `ApiClient.unlock` (:129-131) and, for a second-step lock, `lock-step.js:82`. With no runtime the hunk takes
  no `clientTs` and a non-case answer has no `serverGlobals`, so it makes no call; an undefined `clientTs`
  only skips the ordering guard (state-sync.js:372-383).
- **C4-2.** `client_inventory` (game.rb:1938-1946) and `item_for_answer` (:809-817) are the only inventory
  echoes of the routed controllers (the bootstrap :510, network_access.rb:228 and :243); the raw echoes in
  `Api::GamesController` (:44, :47) are unrouted by design. Both return copies; nothing compares them with the
  stored items. `process_item_reward` returns the station's raw item (:4526) as stated.
- **C4-3.** The name warning runs only when the type error passes and fires on a clue word missing from a
  comparable's name. Clean A (Okafor's "Key" among the five guests' "Key"s, l.4576-4578) and clean D
  (l.5286) are quiet; the type mutation gives the error alone; "Brass key" gives the warning on `brass`
  alone (l.6550-6556). §3.9's "Key, not Brass key" (l.650) agrees.
- **C4-4.** `node run.js C` (Node 22): 0 of 500. `HAX_NO_RELEASE=1`: 40, every one `ko:ahmed
  release:baptiste ...` (Novak and/or Baptiste); `HAX_NO_WARY=1`: 40; both: 120, as the plan says
  (l.5027-5037). The sim's `haxGate` (fixtures.js:406-409) reads `waiting`, `ko`, `released` and wary per
  contact, never `present`, term for term with the ink gate (l.4938-4943); `waiting` is waitL and waitU, a
  release is neither, matching the release knot (`c_waiting` false, `c_released` true, l.5068-5075). Both
  `extra.js` release replays pass. The `deduction-c-release` bridge (l.5187-5193) is consistent with the
  release knot's `!c_comms_locked` guard (nothing locks before C3), the K-C row's JOBS (four entries) and its
  "four bridge files". The KO/release asymmetry (only Ahmed-KO plus Baptiste-released strands without the
  term) follows from the sim's atoms and the plan describes it correctly.
- **C4-5.** `stamp_earned_facts!` (earned_facts.rb:28-41) and the feed union (:20-23, :136-152) are where the
  plan says; diverting cells keeps `earnedFacts` cell-free and `earned_fact_entries` still answers them through
  the `earned` union. Only the other two `feed_answer` callers are missed (C5-1).
- **C4-6.** The client reads its `flagRewards` copy only at flag-station-minigame.js:71 and :508
  (interactions.js:1654 passes it); the server runs the stored copy (`find_flag_rewards`,
  games_controller.rb:4407-4440, hash and array forms). Stripping cell grants leaves the launch marker. DL30's
  exemption matches §4.1.
- **C4-7.** The §11.3 bullet (l.6163-6167) sits in U1's `social-deduction-runtime.test.mjs` list; the spy
  recording adds the reward note.
- **C4-8.** `ded_pr` stores `{ via, id, n }` in §4.5 (l.1309), the queue rebuild (l.2179-2181), and §11.3
  (l.6143-6145); `grantFact` splits `timer:`/`trigger:` on the first `:`. Keys stay unique because `n` is an
  integer after the last `:` and `via` holds none.
- **Numbering.** No DL added, renumbered or reused; no packet id changed; §10.3 has one new row
  (`flag-station-minigame.js`, P10-U1) and no file has two owners at once (games_controller stays S1 -> S2 ->
  S3 in sequence).

## Verdict

**Ready to build.** The C4 fixes are in place and hold against the code; the sim confirms C's gate (0 of 500,
40 without each term). No blocker, no major. Six minors, all in wave 2+ packets' text or tests (S1, S2, U1),
so none of them touches wave 0 (B0 baseline and spikes) or wave 1 (A, D, E, CB, G, H1): building those can
start now, and the minors can be folded in before S1/S2/U1 start.

Counts: **0 blockers, 0 majors, 6 minors (C5-1 to C5-6).**
