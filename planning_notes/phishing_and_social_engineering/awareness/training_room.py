#!/usr/bin/env python3
"""
The awareness training room, shared by every awareness shell
(TRAINING_ROOM_PLAN.md §4–§6).

Each company has its own map type (room_aw_*, copies of room_uni_seminar), but
the skeleton is the same in all five: the host spot, the kiosk's map slot and the
player's start. So the generators share this one module and only the map type,
the chat background and the lighting change by company.

The kiosk needs no position: the map's `kiosk` slot (x 238, y 140, top-left
238,80) places it once the scenario object has `"type": "kiosk"` and no
`position`.

Lighting lives in training_room_lighting.json beside this file.

The generators and apply_training_room.py import this module. For a look:
  python3 training_room.py              # every company's room fields, as JSON
  python3 training_room.py quayholt_insurance
"""
import copy
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

HOST_POSITION = {'x': 5.5, 'y': 3.8}     # sprite centre in tiles (176,122); feet near y 154, head clear of the skirting (ROOMS_REVIEW_C1 t2)
# Per-episode host positions where the default stands on a set piece (ca19: clear of the kiosk).
# Keyed by scenario directory; gen_e8_e17_shells.py e19 host_position must match.
HOST_POSITION_OVERRIDES = {
    'ca19_malware_and_updates': {'x': 4.0, 'y': 3.8},
    'ca19_malware_and_updates_defend': {'x': 4.0, 'y': 3.8},
}


def host_position(shell=None):
    return HOST_POSITION_OVERRIDES.get(shell, HOST_POSITION)


START_POSITION = {'x': 6, 'y': 6.2}      # between host and kiosk (192,198)

_LIGHTING = json.loads((HERE / 'training_room_lighting.json').read_text())

ROOMS = {
    'brightwell_foods':   {'type': 'room_aw_brightwell',    'chatBackground': 'assets/backgrounds/rooms/aw_brightwell_blended.png'},
    'tarrowby_logistics': {'type': 'room_aw_tarrowby',      'chatBackground': 'assets/backgrounds/rooms/aw_tarrowby_blended.png'},
    'quayholt_insurance': {'type': 'room_aw_quayholt',      'chatBackground': 'assets/backgrounds/rooms/aw_quayholt_blended.png'},
    'merrin_sallow':      {'type': 'room_aw_merrin_sallow', 'chatBackground': 'assets/backgrounds/rooms/aw_merrin_sallow_blended.png'},
    'carrholme_services': {'type': 'room_aw_carrholme',     'chatBackground': ''},
}
for _co, _room in ROOMS.items():
    _room['ambient'] = _LIGHTING[_co]['scenario'].get('ambient')
    _room['room_lighting'] = _LIGHTING[_co]['room']


def scenario_lighting(company):
    """The scenario-level block: {"enabled": true, "defaultMode": "on"}, plus the
    company's ambient when it has one."""
    return copy.deepcopy(_LIGHTING[company]['scenario'])


def room_fields(company):
    """Fields for rooms.training_room: type, chatBackground (the room-wide POV
    background) and lighting."""
    room = ROOMS[company]
    out = {'type': room['type']}
    if room['chatBackground']:
        out['chatBackground'] = room['chatBackground']
    out['lighting'] = copy.deepcopy(room['room_lighting'])
    return out


if __name__ == '__main__':
    companies = sys.argv[1:] or list(ROOMS)
    print(json.dumps({co: {'scenario.lighting': scenario_lighting(co),
                           'startPosition': START_POSITION,
                           'host.position': HOST_POSITION,
                           'rooms.training_room': room_fields(co)} for co in companies}, indent=2))
