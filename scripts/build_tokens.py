"""Generate src/app/tokens.css from design/tokens.json.

design/tokens.json is the single source of truth for the Socratic design
system. It holds two looks, Notebook (`notebook`) and Adventure (`world`):
every token in a look-scoped group has

    "$value": {"notebook": "...", "world": "..."}

and the shared groups (typography, spacing) have a plain "$value".

This script writes:

  :root                     every token, with the Notebook values. This is what
                            the app looks like when no look is set, so adding a
                            look changes nothing for Notebook.
  [data-look="notebook"]    every look-scoped token again, Notebook values
  [data-look="world"]       every look-scoped token, Adventure values

Writing the whole look-scoped set under each [data-look] block (not only the
values that differ) matters: a token whose value reads another variable, such as
--paper-pattern reading --color-canvas-grid, is resolved where it is declared,
so it must be declared again in each look's scope.

Every colour also gets an `-rgb` twin holding its channels ("255 138 61").
Tailwind reads colours through it (`rgb(var(--color-ink-rgb) / <alpha-value>)`),
so opacity modifiers (`bg-ink/60`) keep working and every Tailwind colour class
follows the look.

Group -> variable names:
  color.<name>               --color-<name>, --color-<name>-rgb
  topic.<family>.<step>      --color-topic-<family>[-<step>] (mid has no suffix)
  accent.<name>              --color-<name>
  radius.<name>              --radius-<name>
  border.<name>              --border-<name>
  shadow.<name>              --shadow-<name>
  surface.<name>             --surface-<name>
  effect.<name>              --<name>          (verbatim: --outline-width, --paper-pattern, ...)
  font.<name> (per look)     --font-<name>     (font.note only; display and body are shared
                                                and come from next/font in the root layout)
  typography.<step>          --text-<step>, --leading-<step>, --weight-<step>
  spacing.<name>             --spacing-<name>

Run from the repo root after editing tokens.json:

    python scripts/build_tokens.py           # write src/app/tokens.css
    python scripts/build_tokens.py --check   # exit 1 if tokens.css is out of date
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "design" / "tokens.json"
OUT = ROOT / "src" / "app" / "tokens.css"

DEFAULT_LOOK = "notebook"
LOOK_NAMES = {"notebook": "Notebook", "world": "Adventure"}


def rgb_channels(hex_value: str) -> str:
    """'#ff8a3d' -> '255 138 61'."""
    h = hex_value.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f"not a #rrggbb colour: {hex_value}")
    return " ".join(str(int(h[i : i + 2], 16)) for i in (0, 2, 4))


def entries(group: dict):
    """(name, token) pairs of a group, skipping $description and friends."""
    return [(k, v) for k, v in group.items() if not k.startswith("$")]


def value(tok: dict, look: str) -> str:
    v = tok["$value"]
    if isinstance(v, dict) and "fontSize" not in v:
        if look not in v:
            raise KeyError(f"token has no value for look {look!r}: {tok}")
        return v[look]
    return v


def is_per_look(tok: dict) -> bool:
    v = tok["$value"]
    return isinstance(v, dict) and "fontSize" not in v


def color_lines(name: str, val: str) -> list[str]:
    return [f"  --color-{name}: {val};", f"  --color-{name}-rgb: {rgb_channels(val)};"]


def look_lines(tokens: dict, look: str) -> list[str]:
    """Every look-scoped token, with this look's values."""
    out = ["  /* Colors */"]
    for name, tok in entries(tokens["color"]):
        out += color_lines(name, value(tok, look))

    out += ["", "  /* Topic families: mid (fill only), deep (text), wash (background), tint (sticker face) */"]
    for family, steps in entries(tokens["topic"]):
        for step, tok in entries(steps):
            suffix = "" if step == "mid" else f"-{step}"
            out += color_lines(f"topic-{family}{suffix}", value(tok, look))

    out += ["", "  /* Accents */"]
    for name, tok in entries(tokens["accent"]):
        out += color_lines(name, value(tok, look))

    out += ["", "  /* Border Radius */"]
    for name, tok in entries(tokens["radius"]):
        out.append(f"  --radius-{name}: {value(tok, look)};")

    out += ["", "  /* Borders */"]
    for name, tok in entries(tokens["border"]):
        out.append(f"  --border-{name}: {value(tok, look)};")

    out += ["", "  /* Shadows */"]
    for name, tok in entries(tokens["shadow"]):
        out.append(f"  --shadow-{name}: {value(tok, look)};")

    out += ["", "  /* Surfaces */"]
    for name, tok in entries(tokens["surface"]):
        out.append(f"  --surface-{name}: {value(tok, look)};")

    out += ["", "  /* Look effects: outline, paper, button edge (read by globals.css) */"]
    for name, tok in entries(tokens["effect"]):
        out.append(f"  --{name}: {value(tok, look)};")

    out += ["", "  /* Fonts (per look) */"]
    for name, tok in entries(tokens["font"]):
        if is_per_look(tok):
            out.append(f"  --font-{name}: {value(tok, look)};")
    return out


def shared_lines(tokens: dict) -> list[str]:
    """Tokens that are the same in every look."""
    out = ["  /* Typography — Scale */"]
    for name, tok in entries(tokens["typography"]):
        v = tok["$value"]
        out.append(f"  --text-{name}: {v['fontSize']};")
        out.append(f"  --leading-{name}: {v['lineHeight']};")
        out.append(f"  --weight-{name}: {v['fontWeight']};")
    out += ["", "  /* Spacing */"]
    for name, tok in entries(tokens["spacing"]):
        out.append(f"  --spacing-{name}: {tok['$value']};")
    return out


def render(tokens: dict) -> str:
    looks = tokens["$extensions"]["app.socratic.design"]["looks"]
    lines = [
        "/* GENERATED from design/tokens.json by scripts/build_tokens.py — do not edit by hand. */",
        f"/* Default ({LOOK_NAMES[DEFAULT_LOOK]}): :root holds every token, so nothing changes when no look is set. */",
        ":root {",
    ]
    lines += look_lines(tokens, DEFAULT_LOOK)
    lines += [""]
    lines += shared_lines(tokens)
    lines += ["}", ""]
    for look in looks:
        lines += [
            f"/* {LOOK_NAMES.get(look, look)} look (data-look=\"{look}\" on the app root). */",
            f'[data-look="{look}"] {{',
        ]
        lines += look_lines(tokens, look)
        lines += ["}", ""]
    return "\n".join(lines)


def main() -> None:
    tokens = json.loads(SRC.read_text(encoding="utf-8"))
    css = render(tokens)
    if "--check" in sys.argv[1:]:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != css:
            print(f"{OUT.relative_to(ROOT)} is out of date: run python scripts/build_tokens.py")
            sys.exit(1)
        print(f"{OUT.relative_to(ROOT)} is up to date")
        return
    OUT.write_text(css, encoding="utf-8", newline="\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({css.count(chr(10)) + 1} lines)")


if __name__ == "__main__":
    main()
