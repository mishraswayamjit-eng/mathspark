"""The rule for the notes on the wrong options of the Release 4.1 Grade 4 questions.

    python -X utf8 scripts/authoring/g4_notes.py            # check every G4B_, G4_C_ and G4D_ row in the bank
    python -X utf8 scripts/authoring/g4_notes.py --list     # also print every failing option

A wrong option's note is shown to the child who picked that option, so it must be true for the
number the child picked. The three authoring sets (g4a: G4B_, g4b: G4_C_, g4c: G4D_) run
`note_problems()` on every row they build and refuse to write a row that fails; this script runs
it over the bank. src/lib/__tests__/g4AuthoredNotes.test.ts checks the same rule in TypeScript.

For a wrong option that is one number (with a unit or ₹ around it, a fraction or a mixed number),
its note must say where that number comes from, in one of three ways:

  slip    the note writes the sum that gives the option: "E = V", where E is a calculation
          whose exact value is V, the option's number ("That is one part too many:
          90 + 30 = 120."). The note names a slip, and the sum shows that the slip gives V.
  given   V is a number in the question itself, and the note names it ("74 cm is the diameter
          itself. The radius is half of it.").
  check   the note starts "Check it" and puts V back into a true sum ("Check it: 96 ÷ 6 = 16
          minutes, not 15."). This is the note for a nearby number that no named slip gives:
          it names no slip, it only shows the number does not fit.

For a wrong option that is not one number (a time, a compound measure like "3 h 20 min", a
ratio, an expression, a list), every number in the option must appear in its note.

In every note, every written-out sum must be true (scripts/fixes/check.py false_arithmetic).
"""
import importlib.util
import os
import re
import sys
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
PREFIXES = ("G4B_", "G4_C_", "G4D_")

_spec = importlib.util.spec_from_file_location("g4_notes_fixes_check", os.path.join(ROOT, "scripts", "fixes", "check.py"))
_fc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_fc)
false_arithmetic = _fc.false_arithmetic
ungroup = _fc.ungroup

_SINGLE = {"½": "(1/2)", "¼": "(1/4)", "¾": "(3/4)", "⅓": "(1/3)", "⅔": "(2/3)"}

# One number, maybe with ₹ before it and a unit or word after it (no digits in the unit).
_ONE_NUMBER = re.compile(r"(?:₹|Rs\.?)?\s*(\d+(?:\.\d+)?)(?:\s+(\d+)/(\d+)|/(\d+))?\s*([^\d:=+×÷/\-−,]*)")
_NUMBER = re.compile(r"\d+(?:\.\d+)?")
_OPERATOR = re.compile(r"[+\-−–×x*÷/]")
_MIXED = re.compile(r"\s*(\d+)\s+(\d+)\s*/\s*(\d+)\s*")
_MIXED_IN = re.compile(r"(?<![\d./])(\d+)\s+(\d+)\s*/\s*(\d+)(?![\d.])")
# A number as a result: 90, 2.5, 3/4 or 2 3/4 (the left side must be more than this).
_BARE = re.compile(r"\s*\(?\s*\d+(?:\.\d+)?(?:\s*/\s*\d+|\s+\d+\s*/\s*\d+)?\s*\)?\s*")
# A written sum: as scripts/fixes/check.py reads one.
_RUN = _fc._RUN


def clean(text):
    s = ungroup(text or "")
    for k, v in _SINGLE.items():
        s = s.replace(k, v)
    return s.replace("₹", "")


def option_value(text):
    """The option's number, as a Fraction, when the option is one number; otherwise None."""
    m = _ONE_NUMBER.fullmatch(ungroup((text or "").strip()))
    if not m:
        return None
    whole, n, d, d2, unit = m.groups()
    if unit.strip() and not re.fullmatch(r"[A-Za-z°²³%. ]+", unit.strip()):
        return None
    v = Fraction(whole)
    if n is not None:
        if "." in whole:
            return None
        v += Fraction(int(n), int(d))
    elif d2 is not None:
        if "." in whole:
            return None
        v = Fraction(int(whole), int(d2))
    return v


def side_value(side):
    """The exact value of one side of a written sum (plain arithmetic or a mixed number), or None."""
    return _fc._value(_MIXED_IN.sub(r"(\1 + \2/\3)", side))


def written_sums(note):
    """Every written-out sum in the note that is the whole sum (not the tail of a longer one), as
    lists of sides: "3 × 30 = 90" -> ["3 × 30 ", " 90"]."""
    s = clean(note)
    out = []
    for match in _RUN.finditer(s):
        before = s[:match.start()].rstrip()[-1:]
        after = s[match.end():].lstrip()[:1]
        if before and (before in "×x*÷/+-−–%^√(=" or before.isalpha() and s[match.start() - 1:match.start()] != " "):
            continue
        if after and after in "×*÷/+−–%^":
            continue
        out.append(match.group(0).split("="))
    return out


def has_operator(side):
    return bool(_OPERATOR.search(side.replace(" x ", " × ")))


def makes(note, v):
    """True when the note writes a true sum whose result is v: "E = v" with E a calculation."""
    for sides in written_sums(note):
        for left, right in zip(sides, sides[1:]):
            if has_operator(left) and _BARE.fullmatch(right) and not _BARE.fullmatch(left):
                a, b = side_value(left), side_value(right)
                if a is not None and b is not None and a == b == v:
                    return True
    return False


def puts_back(note, v):
    """True when v is a number on the calculation side of a true written sum in the note."""
    for sides in written_sums(note):
        values = [side_value(x) for x in sides]
        if any(x is None for x in values) or len(set(values)) != 1:
            continue
        for x in sides:
            if has_operator(x) and v in {Fraction(t) for t in _NUMBER.findall(x)}:
                return True
    return False


def untrue_sums(note):
    """Written-out sums in the note that are not true. A sum with a letter in it ("3 × (3x − 5) =
    9x − 15") is algebra, which scripts/fixes/check.py would read as times: it is left out."""
    return [bad for bad in false_arithmetic(note) if not re.search(r"[a-z]", bad)]


def slip(made, note, show=None):
    """A wrong option from a named slip, as (option text, note).

    made  the slip's arithmetic as a child would write it, e.g. "330 ÷ 4" or "4 × 30 + 30"
    note  the kind note, with "{sum}" where the sum goes: "That is one part too many: {sum}."
    show  how the option prints its number (default: the plain number)

    The option's number is the value of `made`, worked out by scripts/fixes/check.py's parser (not
    by the generator's own arithmetic), and the note gets "made = that number". So the note always
    writes the sum that gives the option.
    """
    v = side_value(made)
    assert v is not None and has_operator(made), "not a calculation: %r" % made
    assert note.count("{sum}") == 1, "the note needs one {sum}: %r" % note
    text = (show or plain)(v)
    return text, note.replace("{sum}", "%s = %s" % (made.strip(), plain(v)))


def plain(v):
    """A number as the notes print it: 12, 2.5, or 7/3 when it is not a finite decimal."""
    v = Fraction(v)
    if v.denominator == 1:
        return str(v.numerator)
    d = v.denominator
    for p in (2, 5):
        while d % p == 0:
            d //= p
    if d != 1:
        return "%d/%d" % (v.numerator, v.denominator)
    k = 0
    while (v * 10 ** k).denominator != 1:
        k += 1
    s = str(abs(v.numerator) * 10 ** k // v.denominator).rjust(k + 1, "0")
    return ("-" if v < 0 else "") + s[:-k] + "." + s[-k:]


def numbers(text):
    return {Fraction(t) for t in _NUMBER.findall(clean(text))}


def note_kind(option, note, question):
    """'slip', 'given', 'check', 'words' (not one number; its numbers are in the note), or None."""
    v = option_value(option)
    if v is None:
        return "words" if numbers(option) <= numbers(note) else None
    if note.lstrip().lower().startswith("check it"):
        return "check" if puts_back(note, v) else None
    if makes(note, v):
        return "slip"
    if v in numbers(question) and v in numbers(note):
        return "given"
    return None


def note_problems(row):
    """What is the matter with the notes on a row's wrong options (empty when nothing is)."""
    out = []
    key = row["correctAnswer"]
    for o in row["options"]:
        letter = o["id"]
        note = (row.get("misconceptions") or {}).get(letter, "") or ""
        for bad in untrue_sums(note):
            out.append("%s option %s: the note's sum %s is not true" % (row["id"], letter, bad))
        if letter == key:
            continue
        if not note.strip():
            out.append("%s option %s: no note" % (row["id"], letter))
            continue
        if note_kind(o["text"], note, row.get("questionText", "")) is None:
            if option_value(o["text"]) is None:
                out.append("%s option %s (%s): the note does not mention every number in the option: %r" % (row["id"], letter, o["text"], note))
            elif note.lstrip().lower().startswith("check it"):
                out.append("%s option %s (%s): a 'Check it' note must put %s back into a true sum: %r" % (row["id"], letter, o["text"], o["text"], note))
            else:
                out.append("%s option %s (%s): the note does not write the sum that gives %s (and it is not a number in the question): %r" % (
                    row["id"], letter, o["text"], o["text"], note))
    return out


def main():
    sys.path.insert(0, os.path.join(ROOT, "scripts", "bank"))
    import bank
    rows = [q for q in bank.load_bank() if q["id"].startswith(PREFIXES)]
    problems = []
    for q in rows:
        problems += note_problems(q)
    by = {}
    for p in problems:
        pre = next(x for x in PREFIXES if p.startswith(x))
        by[pre] = by.get(pre, 0) + 1
    if problems:
        if "--list" in sys.argv:
            for p in problems:
                print("  " + p)
        print("%d notes fail the rule (%s) in %d rows" % (len(problems), ", ".join("%s %d" % kv for kv in sorted(by.items())), len(rows)))
        sys.exit(1)
    print("all wrong-option notes of %d rows (G4B_, G4_C_, G4D_) say where their number comes from" % len(rows))


if __name__ == "__main__":
    main()
