# test_feed_read_quest: scripted playtest (feed_fact read rule)

A cut-down copy of `test_pq_quests` with one extra NPC. Mara Quill (`pq_poster`) posts one fact to Friendface, about ten seconds after you meet her
(`needsDeferMin` 0.5, social_media need at 50 and falling 60 a minute, urgent at 40). Sam Ross's casebook quest (`ded_pq_ross`) has step 1 of kind
`feed_fact` on that fact (`pq_post_fact`, global `se_intel_pq_post_fact`). Step 2 is the usual "talked" step. Not a mission.

The server rule under test: a post counts as read when the server has served it AND the player tapped it, or had it on screen for 1.5 s with the OSINT
browser as the open top scene (global `se_feed_read_pq_post_fact`). The Rails half is `test/controllers/break_escape/feed_read_quest_scenario_test.rb`
(real serve route, sync of the read, hostile syncs). The browser half is below. No beat sends a forged request.

## Setup

Keyless server, a port from your brief (never :3000, :3001, :3085, :3086 or :3098). Make a fresh game of `test_feed_read_quest` each time a beat says "fresh".
Deal the casebook with the usual test_pq_quests fixture so Ross is a member with a quest. Open the casebook from the case board in the hall (`pq_board`).

## Beats

Each beat starts in `pq_hall` with a fresh game. Talk to Mara first (this is what lets the server serve her post), then wait for the "Mara Quill posted" toast
(about 10 to 40 s). Do not open the feed until the toast has shown.

### (a) Shown for 2 s ticks the step

1. Open the casebook, Quests page, Sam Ross. Step 1 ("Read Mara Quill's post on Friendface") is unticked.
2. Open the OSINT browser (her phone, or the Friendface page). Leave her post fully on screen and do not touch it for 2 s.
3. Close the browser, open the Quests page again. Step 1 is ticked. Step 2 is still unticked until you talk to Ross.
4. Reload the page. Step 1 is still ticked.

### (b) A tap ticks it in a fresh game

1. Fresh game, talk to Mara, wait for the toast.
2. Open the OSINT browser and tap her post at once (inside 1.5 s). The fact is added to your notes.
3. Open the Quests page. Step 1 is ticked.

### (c) Opening and closing inside 0.5 s does not tick it

1. Fresh game, talk to Mara, wait for the toast.
2. Open the OSINT browser and close it again within 0.5 s, without tapping the post. Repeat three times.
3. Open the Quests page. Step 1 is NOT ticked. (`se_feed_read_pq_post_fact` is absent from the game's globals.)
4. Open the browser and leave the post on screen for 2 s: step 1 now ticks, as in (a).

### (d) Never served

1. Fresh game, do not talk to Mara and do not open the browser. Step 1 is unticked after 60 s.
