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

Each beat starts in `pq_hall` with a fresh game. Talk to Mara first (this is what lets the server serve her post).

**Reaching Mara's profile.** Her PC is locked, so the way in is to KO her and take her phone (Mara or the cultists can KO you). Picking up the phone opens
the browser on her profile after about 1 s, so the post counts as read unless you close the browser within 1.5 s. Beats that need an unread post
(c, e) must close it that fast, or open the profile some other way and keep the post off screen.

**No toast.** "Mara Quill posted on Friendface" only shows for a visitor who has opened Friendface before (`se_osint_state.visited`, social-feed.js).
A first-time visitor gets none, and the post can take a minute or two of game time. To tell it has been served: leave Mara's profile open, where the
post appears by itself (the page re-renders on `npc_posted:pq_poster`); or look for `pq_poster` in `feedRevealed` in the game's player state.
Do not wait for a toast.

### (a) Shown for 2 s ticks the step

1. Open the casebook, Quests page, Sam Ross. Step 1 ("Read Mara Quill's post on Friendface") is unticked.
2. Open the OSINT browser (Mara's phone, once you have it). Leave her post fully on screen and do not touch it for 2 s.
3. Close the browser, open the Quests page again. Step 1 is ticked. Step 2 is still unticked until you talk to Ross.
4. Reload the page. Step 1 is still ticked.

### (b) A tap ticks it in a fresh game

1. Fresh game, talk to Mara, wait until her post is served (see above).
2. Open the OSINT browser and tap her post at once (inside 1.5 s). The fact is added to your notes.
3. Open the Quests page. Step 1 is ticked.

### (c) Opening and closing inside 0.5 s does not tick it

1. Fresh game, talk to Mara, wait until her post is served (see above).
2. Open the OSINT browser and close it again within 0.5 s, without tapping the post. Repeat three times.
3. Open the Quests page. Step 1 is NOT ticked. (`se_feed_read_pq_post_fact` is absent from the game's globals.)
4. Open the browser and leave the post on screen for 2 s: step 1 now ticks, as in (a).

### (e) Hidden before 1.5 s, then shown with no scroll

1. Fresh game, post served, browser open with the post fully on screen.
2. Hide the tab (or switch to another window) before 1.5 s, stay away for a few seconds. Step 1 is not ticked.
3. Show the tab again and do not scroll or tap. Within about 2 s step 1 ticks (the clock restarts on the first active tick; no scroll is needed).

### (f) A tall post

1. Use a small window, or a post taller than the scroll area. A post counts as in view when half of the scroll area is covered by it, or half of the post is.
2. Fill half the scroll area with the post and leave it for 2 s. Step 1 ticks.
3. The observer reports in steps of 0.05 of the post's height, so for a very tall post the change is coarse (about 5% of the post). A tester may need to scroll a little further than the exact half mark.

### (d) Never served

1. Fresh game, do not talk to Mara and do not open the browser. Step 1 is unticked after 60 s.
