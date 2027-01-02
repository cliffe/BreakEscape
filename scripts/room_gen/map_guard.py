"""The map builders' shared guard: a finished room map is often edited after it is built, so a
builder leaves alone a map that differs from what it would write, unless
--overwrite-hand-edits is given, and names the maps it left.

  overwrite, argv = take_flag(sys.argv[1:])
  left = [stem for stem, maps in built if not write_maps(stem, maps, overwrite)]
  exit_if_left(left)

A builder that repaints a base map also calls refuse_painted(), before it writes anything.
"""
import json
from pathlib import Path

FLAG = "--overwrite-hand-edits"


def take_flag(argv):
    """(whether the flag is there, the other arguments)."""
    return FLAG in argv, [a for a in argv if a != FLAG]


def differs(path: Path, wanted) -> bool:
    """Whether a map file exists and holds something other than wanted (parsed JSON; unreadable counts)."""
    if not path.exists():
        return False
    try:
        return json.loads(path.read_text()) != wanted
    except (OSError, ValueError):
        return True


def leave(stem: str):
    print(f"{stem}: left alone, the existing map differs from what would be written ({FLAG} replaces it)")


def write_maps(stem: str, maps: dict, overwrite: bool = False) -> bool:
    """Write one room's files, {path: text}. Returns False, writing none of them, when an
    existing one differs from its text and overwrite is not set."""
    if not overwrite and any(differs(path, json.loads(text)) for path, text in maps.items()):
        leave(stem)
        return False
    for path, text in maps.items():
        path.write_text(text)
    return True


def exit_if_left(left: list):
    """Exit non-zero, naming the maps left alone."""
    if left:
        raise SystemExit(f"\n{len(left)} map(s) left alone: {', '.join(left)}")


def refuse_painted(base: Path, *tilesets: str):
    """Exit if the base map already has a tileset the builder is about to add: painting it again
    would stack a second painting on the first. The flag does not lift this."""
    held = sorted({t.get("name") for t in json.loads(base.read_text())["tilesets"]} & set(tilesets))
    if held:
        raise SystemExit(f"{base.name} already holds the painting ({', '.join(held)}); nothing written.")
