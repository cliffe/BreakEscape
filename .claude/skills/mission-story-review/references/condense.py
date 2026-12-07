#!/usr/bin/env python3
"""Condense a playtest transcript to what the player sees/hears.
Drops EVENT/STATE/capture NOTE lines, SCREEN lines that repeat a READ,
BARK lines that repeat a PHONE npc line, and 'moves away/toward' WORLD noise.
Truncates nothing that is spoken. Usage: condense.py IN OUT"""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
out, recent_phone, last_read = [], [], ''
skip_block = False
pre = re.compile(r'^- \[T\+([0-9:]+) \| ([^\]]*)\] (.*)$')
for raw in open(src, encoding='utf-8'):
    line = raw.rstrip('\n')
    m = pre.match(line)
    if not m:
        if skip_block and line.startswith('    '):
            continue
        skip_block = False
        out.append(line); continue
    skip_block = False
    t, room, body = m.groups()
    tag = body.split(' ', 1)[0]
    if tag in ('EVENT', 'STATE') or body.startswith('NOTE: capture'):
        skip_block = True; continue
    if tag == 'WORLD:' and re.search(r'moves (away from|toward|towards) the player', body):
        continue
    if tag == 'PHONE' and '(npc):' in body:
        recent_phone = (recent_phone + [body.split('(npc):', 1)[1].strip()])[-6:]
    if body.startswith('BARK Agent HaX:') and body.split(':', 1)[1].strip() in recent_phone:
        continue
    if tag == 'READ':
        last_read = body
    if tag == 'SCREEN:' and last_read and body[8:60].replace('×', '').strip()[:30] in last_read:
        continue
    out.append(f'- [{t} | {room}] {body}')
# collapse identical consecutive lines (ignoring timestamp)
final, prev, n = [], None, 0
def flush():
    if prev is not None:
        final.append(prev[1] + (f'  (x{n})' if n > 1 else ''))
for l in out:
    key = re.sub(r'^- \[T\+[0-9:]+ \| ', '- [', l)
    if prev and key == prev[0] and not l.startswith('    '):
        n += 1; continue
    flush(); prev, n = (key, l), 1
flush()
open(dst, 'w', encoding='utf-8').write('\n'.join(final) + '\n')
