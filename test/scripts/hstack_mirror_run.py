#!/usr/bin/env python3
"""Runs the two Python placement mirrors (scripts/predict_door_sides.py and scripts/check_door_alignment.py)
over the scenarios in test/fixtures/hstack_geometry/js_placement.json and prints what each computed as JSON:

  {scenario: {predict: {room: [x, y]}, align: {room: [x, y]}, doors: {room: [[dir, to, x, y], ...]},
              align_bad: [...]}}

doors are check_door_alignment.door() for every single (string) connection whose neighbour points back with a
single connection; the engine's array connections are not modelled by that script. Called by
test/scripts/geometry_stacking_test.rb."""
import json, os, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
sys.dont_write_bytecode = True
import check_door_alignment as cda
import predict_door_sides as pds

fixture = json.load(open(os.path.join(ROOT, 'test/fixtures/hstack_geometry/js_placement.json')))
out = {}
for name, f in fixture.items():
    sc = f['scenario']
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, 'scenario.json')
        json.dump(sc, open(path, 'w'))
        pds.load = lambda p: json.load(open(p))  # skip the validator subprocess: the scenario is already plain JSON
        _, rooms, _, pos = pds.compute(path)
        P, D, _ = cda.layout(sc)
        res = cda.run(path, as_json=True)
    doors = {}
    for rid, r in sc['rooms'].items():
        for d, con in (r.get('connections') or {}).items():
            back = sc['rooms'][con]['connections'].get(cda.OPP[d]) if isinstance(con, str) else None
            if not isinstance(con, str) or back != rid:
                continue
            x, y = cda.door(rid, d, P, D)
            doors.setdefault(rid, []).append([d, con, x, y])
    out[name] = {'predict': {k: list(v) for k, v in pos.items()}, 'align': {k: list(v) for k, v in P.items()},
                 'doors': doors, 'align_bad': res['bad']}
print(json.dumps(out))
