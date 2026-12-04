# ca16 drop snap (fix/ca16-drop-near)
Engine: dropInventoryItem (item-drop.js) puts a floor drop into the nearest accepting receptacle within 3 tiles of its edge (NEAR_RECEPTACLE_SNAP_TILES; a receptacle's own larger radius still wins), via putInventoryItem, toast "Put in <label>.". receptaclesInRange gained an atLeastTiles argument (receptacle-drop.js). Unit tests in test/js/item-drop.test.mjs. No content change needed; the Done nudge (optional item 3) was not done.
Copy: ca16 debrief "sometimes on purpose" (ca16, defend twin, e16/defend.json source).
Proof (keyless :3490, games 16218/16219/16229): proof/run_*.log, proof/{snap,side,far}/*.png. snap: 61 px below the tray, nearest was the waste bin so the items went into waste (correct by nearest rule). side: 52 px left of the tray, menu offered only Drop here, items went into the returns tray, Done completes clear_ross_desk. far: ~200 px away, floor drop, no into.

Final suites ran on e69911a703 (main 52916ae49c merged): JS 1310/0, Rails 7311 runs 0 failures 6 skips, drift 0, validator 0 errors both twins, proof5 OK.
