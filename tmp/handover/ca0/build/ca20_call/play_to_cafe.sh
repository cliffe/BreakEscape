#!/bin/bash
# play_to_cafe.sh GAMEID : open session, skip to cafe, enter cafe
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
T=tmp/handover/ca0/build/ca20_call
export BE_SPRITE=female_office_worker_v2
tools/playtest/session-start.sh --url "http://127.0.0.1:3440/break_escape/games/$1?skip_resume=1" >/dev/null 2>&1; sleep 4
$T/ev.sh 'window.__test.throttleFps(20); document.querySelector(".title-screen-prompt")?.click(); return 1' >/dev/null; sleep 2
$T/ev.sh "window.eventDispatcher.emit('episode_world_beat',{beatId:'cafe_day'}); setTimeout(()=>document.getElementById('tutorial-no')?.click(),1500); return 1" >/dev/null; sleep 4
$T/ci.sh Continue 3 >/dev/null; sleep 2; $T/ci.sh "Will do" 3 >/dev/null
$T/c.sh '{"cmd":"eval","fn":"() => JSON.stringify(window.__test.enterRoom(\"cafe\"))"}' >/dev/null; sleep 8
$T/c.sh '{"cmd":"eval","fn":"() => window.__test.moveToNear(\"player_laptop\").then(r=>1)"}' 40 >/dev/null; sleep 3
$T/c.sh "{\"cmd\":\"eval\",\"fn\":\"() => JSON.stringify(window.__test.interact('player_laptop'))\"}" >/dev/null; sleep 2
$T/c.sh '{"cmd":"eval","fn":"() => JSON.stringify(window.__test.chooseInteractionMenu(\"Wi-Fi\"))"}' >/dev/null; sleep 2
$T/ci.sh zzz 1 | head -1
N=100 $T/ev.sh 'return window.__test.getState().player.room'
