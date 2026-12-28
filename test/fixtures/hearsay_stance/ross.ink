// Fixture for test/support/hearsay_stance_scenario.rb: this NPC says these two dealt hearsay cards.
VAR hearsay_dealt = false
VAR hs_says_pq_hs_ross_o = false
VAR hs_says_pq_hs_ross_b = false

-> hub

=== hub ===
+ [Ask about item 1.] -> pq_hs_ross_o
+ [Ask about item 2.] -> pq_hs_ross_b
+ [Goodbye.] -> END

=== pq_hs_ross_o ===
# grant_fact:pq_hs_ross_o
{hs_says_pq_hs_ross_o: I saw it.|I saw nothing.}
-> hub

=== pq_hs_ross_b ===
# grant_fact:pq_hs_ross_b
{hs_says_pq_hs_ross_b: I saw it.|I saw nothing.}
-> hub
