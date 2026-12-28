// Fixture for test/js/validator-has-type-sync.test.mjs: reads has_key and never sets it.
VAR has_key = false

=== start ===
Keeper: Evening.
-> hub

=== hub ===
* {has_key} [May I borrow the key?] -> lend
+ [Goodbye.] -> END

=== lend ===
#give_item:key:keeper_key
Keeper: Here you are.
-> hub
