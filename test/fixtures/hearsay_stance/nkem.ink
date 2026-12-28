// Fixture for test/support/hearsay_stance_scenario.rb: this NPC says these two dealt hearsay cards.
VAR hearsay_dealt = false
VAR hs_says_pq_hs_nkem_b = false
VAR hs_says_pq_hs_nkem_w = false

-> hub

=== hub ===
+ [Ask about item 1.] -> pq_hs_nkem_b
+ [Ask about item 2.] -> pq_hs_nkem_w
+ [Goodbye.] -> END

=== pq_hs_nkem_b ===
# grant_fact:pq_hs_nkem_b
{hs_says_pq_hs_nkem_b: I saw it.|I saw nothing.}
-> hub

=== pq_hs_nkem_w ===
# grant_fact:pq_hs_nkem_w
{hs_says_pq_hs_nkem_w: I saw it.|I saw nothing.}
-> hub
