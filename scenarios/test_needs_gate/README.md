# test_needs_gate

Engine test for E-Gate (needs NPCs crossing gates). Not a mission.

- Priya (`priya`) is on the print room gate's `openFor` and may unlock `print_room`. Her `print` need sends her through the gate; `unlockRoomForNpc` unlocks and loads the room.
- Owen (`owen`) has the same need but is not on `openFor`, so the gate is a wall for him.
- Wear the visitor lanyard (`visitor_pass`) to follow her through. Standing in the gateway makes her turn back and the job fails `gate_held`.
- Her card lies on her desk while she is away: clone it with the cloner, present it at the door.
- The keyboard dock in the print room takes the keylogger from your kit.

Validate: `ruby scripts/validate_scenario.rb scenarios/test_needs_gate/scenario.json.erb --skip-ink`
