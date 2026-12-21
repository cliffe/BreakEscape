# Test: Open button on the post toast

Engine feature: a Friendface post toast ("<who> posted on <site>") carries an **Open** button when a held phone can show the post. A press opens that phone's browser at the poster's profile. Without a held phone the toast reads as before. Nothing to solve.

## Time budget

Posts come in real time. Each NPC posts about once every 80 s after the room loads (server floor 51 s), whatever the player is doing, so the feeds run down with the clock, not with the beats:

- Jake has 12 posts (about 15 minutes of feed), Kim has 6 (about 7 minutes). Kim starts posting when the annex loads, so reach her before beat D's wait.
- Allow one to two minutes per beat that waits for a post. Never step the needs clock.
- The validator's "sync budget: Friendface posts 18/10" warning is deliberate: the beats need the posts.

## Beats

Start in the office. Jake (PC, no phone) and Lena are here; Kim is north in the annex.

- **A. No phone.** Wait for Jake's first post. The toast reads "Jake Brooks posted on Friendface" with no button.
- **B. Own phone.** Pick up "Your phone" (by the south-west wall). The browser opens about a second later and clears its badge. Close it. Wait for Jake's next post, then press **Open**: the browser opens at Jake's profile with the newest post listed.
- **C. Held during a chat.** Talk to Lena and stay past one of Jake's posts. No toast while the chat is open. Close the chat: the toast shows with its button and **Open** works.
- **D. Kim's phone.** In the annex ask Kim for her phone ("Could I borrow your phone for a bit?"). She goes on posting from her PC. With both phones held, press **Open** on a Kim toast: Kim's phone opens at her profile and its badge clears. Your own phone's badge keeps counting.
- **E. Busy.** With a post toast on screen, open the lab sheet workstation (east wall of the office), then press **Open**. After up to about 6 s a warning says to close the screen first, and nothing else opens.

Also check: a toast held over a screen is dropped unseen if you opened that poster's profile meanwhile (opening the own phone from the bag, at the site home, drops nothing). A toast that was already held without a button stays without one.
