// Fixture for test/support/hearsay_stance_scenario.rb: this NPC says these two dealt hearsay cards.
VAR hearsay_dealt = false
VAR hs_says_pq_hs_vale_m = false
VAR hs_says_pq_hs_vale_w = false

-> hub

=== hub ===
+ [Ask about item 1.] -> pq_hs_vale_m
+ [Ask about item 2.] -> pq_hs_vale_w
+ [Goodbye.] -> END

=== pq_hs_vale_m ===
# grant_fact:pq_hs_vale_m
{hs_says_pq_hs_vale_m: I saw it.|I saw nothing.}
-> hub

=== pq_hs_vale_w ===
# grant_fact:pq_hs_vale_w
{hs_says_pq_hs_vale_w: I saw it.|I saw nothing.}
-> hub
