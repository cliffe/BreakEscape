#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
tools/playtest/cmd.sh 1 "$1" ${2:-60}
