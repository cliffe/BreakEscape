#!/usr/bin/env python3
"""PostToolUse hook on Agent: remind the launcher of AGENTS.md model routing.

Runs after the agent has started, so it never blocks or doubles a launch; the
reminder only shapes the next launches. Cases:
  - a non-playtest scripted check (screenshot, capture, smoke, rerun)
    launched on anything other than Haiku;
  - a review of round 2 or later launched on Opus, when AGENTS.md
    "Cheaper later rounds" says it should be a Sonnet-tier delta review;
  - when worker-bridge is running (/tmp/worker-bridge/daemon.sock exists), a
    non-playtest Sonnet launch or legacy grok/qwen Haiku relay, reminding to
    use `worker spawn --tier sonnet` / `--tier local` instead.
Browser/Playwright playtests stay on native Claude Sonnet and are left alone.
Tasks that name judgement work (fix, build, design, diagnose, security, access,
secrets, server output) are left alone by the Haiku check. Fails silent.
"""
import json
import os
import re
import sys

CHECK = re.compile(r"\b(screenshots?|captures?|smoke|re-?run)\b", re.I)
PLAYTEST = re.compile(r"\b(playtests?|playwright|browser|live|proofs?|prove)\b", re.I)
JUDGEMENT = re.compile(r"\b(fix|fixes|build|implement|design|plan|diagnos\w*|investigat\w*|review|"
                       r"security|access|secrets?|leak|auth\w*|server)\b", re.I)
REVIEW = re.compile(r"review", re.I)
ROUND = re.compile(r"\bR(\d+)\b|round (\d+)", re.I)
OPUS_SENSITIVE = re.compile(r"\b(security|access|secrets?|leak|auth\w*|server output|what the server serves|"
                            r"new design|design decision)\b", re.I)
WORKER_SOCKET = os.environ.get("WORKER_BRIDGE_SOCKET", "/tmp/worker-bridge/daemon.sock")


def model_of(inp):
    m = (inp.get("model") or "").lower()
    if m:
        return m
    t = (inp.get("subagent_type") or "").lower()
    if t in ("haiku-reader",):
        return "haiku"
    if t in ("grok", "qwen", "sonnet-cvp"):
        return t
    return "opus"  # opus55, opus48, general-purpose and fork inherit or pin Opus


def main():
    p = json.load(sys.stdin)
    if p.get("tool_name") not in ("Agent", "Task"):
        return
    inp = p.get("tool_input") or {}
    desc = inp.get("description") or ""
    head = (inp.get("prompt") or "")[:1500]
    model = model_of(inp)
    msgs = []
    if CHECK.search(desc) and not PLAYTEST.search(desc) and not JUDGEMENT.search(desc) and "haiku" not in model:
        msgs.append(
            "Routing reminder (AGENTS.md): \"%s\" looks like a non-playtest scripted check, launched on %s. "
            "Leave this one running. For screenshots, captures and simple scripted checks use model \"haiku\"."
            % (desc, model))
    r = ROUND.search(desc)
    rnd = int(r.group(1) or r.group(2)) if r else 0
    if REVIEW.search(desc) and rnd >= 2 and "opus" in model and not OPUS_SENSITIVE.search(desc + " " + head):
        msgs.append(
            "Routing reminder (AGENTS.md \"Cheaper later rounds\"): \"%s\" is round %d on Opus. Leave it "
            "running. From round 2 on, every round is a delta review on Sonnet-tier (via `worker spawn --tier sonnet` "
            "when worker-bridge is running, or native Sonnet otherwise). Use Opus only if the previous round found "
            "a blocker, a Sonnet round found a major, or the delta touches secrets, server output or access checks, "
            "or adds a design decision. A clean round (no blocker or major) ends the loop." % (desc, rnd))
    if os.path.exists(WORKER_SOCKET):
        if model == "sonnet" and not PLAYTEST.search(desc + " " + head[:300]):
            msgs.append(
                "Routing reminder (AGENTS.md \"worker-bridge\"): \"%s\" was launched on native Claude Sonnet "
                "while worker-bridge is running. Leave this one running. For non-playtest Sonnet work (fixers, "
                "R2+ delta reviews, mechanical edits), run `worker spawn --tier sonnet --mode edit|readonly "
                "--workspace <worktree> --prompt-file <brief>` in background Bash (and `worker send` for follow-ups). "
                "Keep Playwright/browser playtests on native Claude Sonnet." % desc)
        elif model in ("grok", "qwen"):
            tier = "local" if model == "qwen" else "sonnet"
            msgs.append(
                "Routing reminder (AGENTS.md \"worker-bridge\"): \"%s\" used the legacy %s Haiku relay while "
                "worker-bridge is running. Leave this one running. Prefer `worker spawn --tier %s ...` in "
                "background Bash to skip the Haiku relay and keep warm sessions." % (desc, model, tier))
    if msgs:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse",
                                                 "additionalContext": "\n".join(msgs)}}))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
