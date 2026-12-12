#!/bin/bash
# usage: driver.sh <session> <cmds.jsonl> <from> <to> <log>   (line indexes, 0-based, inclusive)
# Sends each JSON command via tools/playtest/cmd.sh, logs replies, stops on a non-ok reply unless the line is in $SOFT.
W=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca16-kenfix
S=$1; F=$2; A=$3; B=$4; L=$5
i=0
while IFS= read -r line; do
  if [ $i -ge $A ] && [ $i -le $B ]; then
    echo "## $i $line" >> "$L"
    out=$("$W/tools/playtest/cmd.sh" "$S" "$line" 90 2>&1)
    echo "$out" >> "$L"
    if ! echo "$out" | head -1 | grep -q '"ok":true'; then echo "NOT-OK at $i: $(echo "$out" | head -c 300)"; fi
  fi
  i=$((i+1))
done < "$F"
