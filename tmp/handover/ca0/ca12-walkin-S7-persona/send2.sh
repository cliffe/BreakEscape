#!/bin/bash
# usage: send.sh '<js expr>' [waitsecs]
cd "$(dirname "$0")"; : > .mark; L=$(wc -l < out2.log)
echo "$1" > in2.fifo
for i in $(seq 1 ${2:-120}); do sleep 1; if tail -n +$((L+1)) out2.log | grep -q -- '--END--'; then break; fi; done
tail -n +$((L+1)) out2.log | grep -v -- '--END--' | cut -c1-${3:-3000}
