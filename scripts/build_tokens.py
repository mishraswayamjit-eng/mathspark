"""Generate src/app/tokens.css from design/tokens.json.

design/tokens.json is the single source of truth for the Socratic design
system. Tailwind reads it directly (tailwind.config.ts); this script emits the
same values as CSS custom properties for the hand-written classes in
src/app/globals.css.

The `topic` and `accent` groups belong to the Notebook look. They are written
twice: on :root (so they work before the app shell sets the attribute) and
under [data-look="notebook"] (so a later look can override them without
touching pages). Every colour also gets an `-rgb` twin holding its channels
("255 138 61"), which Tailwind uses for opacity modifiers (`bg-hl/60`) and the
decoration utilities use for translucent fills.

Run from the repo root after editing tokens.json:

    python scripts/build_tokens.py
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "design" / "tokens.json"
OUT = ROOT / "src" / "app" / "tokens.css"


def rgb_channels(hex_value: str) -> str:
    """'#ff8a3d' -> '255 138 61'."""
    h = hex_value.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f"not a #rrggbb colour: {hex_value}")
    return " ".join(str(int(h[i : i + 2], 16)) for i in (0, 2, 4))


def color_lines(name: str, value: str) -> list[str]:
    return [f"  --color-{name}: {value};", f"  --color-{name}-rgb: {rgb_channels(value)};"]


def look_lines(tokens: dict) -> list[str]:
    """Topic families and accents (Notebook look)."""
    out = ["  /* Topic families: mid (fill only), deep (text), wash (background) */"]
    for family, steps in tokens["topic"].items():
        if family.startswith("$"):
            continue
        for step, tok in steps.items():
            suffix = "" if step == "mid" else f"-{step}"
            out += color_lines(f"topic-{family}{suffix}", tok["$value"])
    out += ["", "  /* Accents */"]
    for name, tok in tokens["accent"].items():
        if name.startswith("$"):
            continue
        out += color_lines(name, tok["$value"])
    return out


def main() -> None:
    tokens = json.loads(SRC.read_text(encoding="utf-8"))
    lines = [
        "/* GENERATED from design/tokens.json by scripts/build_tokens.py — do not edit by hand. */",
        ":root {",
        "  /* Colors */",
    ]
    for name, tok in tokens["color"].items():
        lines += color_lines(name, tok["$value"])

    lines += ["", "  /* Notebook look: default values (also set under [data-look] below) */"]
    lines += look_lines(tokens)

    lines += ["", "  /* Typography — Scale */"]
    for name, tok in tokens["typography"].items():
        v = tok["$value"]
        lines.append(f"  --text-{name}: {v['fontSize']};")
        lines.append(f"  --leading-{name}: {v['lineHeight']};")
        lines.append(f"  --weight-{name}: {v['fontWeight']};")

    lines += ["", "  /* Spacing */"]
    for name, tok in tokens["spacing"].items():
        lines.append(f"  --spacing-{name}: {tok['$value']};")

    lines += ["", "  /* Border Radius */"]
    for name, tok in tokens["radius"].items():
        lines.append(f"  --radius-{name}: {tok['$value']};")

    lines += ["", "  /* Borders */"]
    for name, tok in tokens["border"].items():
        lines.append(f"  --border-{name}: {tok['$value']};")

    lines += ["", "  /* Shadows */"]
    for name, tok in tokens["shadow"].items():
        lines.append(f"  --shadow-{name}: {tok['$value']};")

    lines += ["", "  /* Surfaces */"]
    for name, tok in tokens["surface"].items():
        lines.append(f"  --surface-{name}: {tok['$value']};")

    lines += ["}", ""]

    lines += [
        "/* Notebook look. The app shell sets data-look=\"notebook\" on the app root. */",
        '[data-look="notebook"] {',
    ]
    lines += look_lines(tokens)
    lines += ["}", ""]
    OUT.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(lines)} lines)")


if __name__ == "__main__":
    main()
