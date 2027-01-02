"""Shared helpers for the g4b authoring pass (new Grade 4 questions, Release 4.1).

Every question is made by a generator function in one of the topic modules (t_*.py). A generator
computes its answer with exact arithmetic, works it out a second, independent way, and asserts the
two agree before it returns anything. It also builds three distractors from named slips, each with
a kind note. This module holds what the topic modules share: seeded randomness, the option
builder, lesson (teach) helpers and the speech converter.

Wrong-option notes follow the rule in scripts/authoring/g4_notes.py: a note names a slip only
when the option is exactly what that slip gives, and writes the slip's sum. Build such options
with `slip(made, note, show)`: the option's number is the value of `made` ("330 ÷ 4"), so the
number shown is by construction what the stated slip gives. A number that no named slip gives
gets a "Check it: ..." note that puts the number back into a true sum and names no slip.

Nothing here writes files; build.py does.
"""
import hashlib
import os
import random
import re
import sys
from fractions import Fraction

sys.path.insert(0, os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")))
from g4_notes import note_problems, option_value, plain, side_value, slip  # noqa: E402,F401


def whole(made):
    """True when the arithmetic `made` ("330 ÷ 4") comes out as a whole number above 0."""
    v = side_value(made)
    return v is not None and v.denominator == 1 and v > 0


def wslip(made, note, show=None):
    """slip() for a slip that must give a whole number above 0; None when it does not (the option
    builder skips None, so the next slip in the list is used instead)."""
    return slip(made, note, show) if whole(made) else None

PREFIX = "G4_C_"          # ids G4_C_<TOPIC>_nnn: unique to this pass, and read as Grade 4 by
                          # src/lib/living/expr/grade4.ts (which needs "G4_" or "G4A_")
SOURCE = "g4_authored"    # the same source as the G4A_ rows


class Skip(Exception):
    """A drawn set of numbers does not fit the type; the builder draws again."""


def need(cond):
    if not cond:
        raise Skip()


def rng_for(*key):
    h = hashlib.sha256("|".join(str(k) for k in key).encode("utf-8")).hexdigest()
    return random.Random(int(h[:16], 16))


def pick(key, items):
    h = hashlib.sha256(str(key).encode("utf-8")).hexdigest()
    return items[int(h[:8], 16) % len(items)]


# ── Numbers as printed ───────────────────────────────────────────────────────

def fmt(v):
    """A number as printed: whole numbers plain, exact decimals without trailing zeros."""
    if isinstance(v, Fraction):
        if v.denominator == 1:
            return str(v.numerator)
        d = v.denominator
        while d % 2 == 0:
            d //= 2
        while d % 5 == 0:
            d //= 5
        if d != 1:
            raise ValueError("not a terminating decimal: %s" % v)
        s = "%.6f" % (v.numerator / v.denominator)
        # exact check: rebuild from the string
        s = s.rstrip("0").rstrip(".")
        assert Fraction(s) == v, (s, v)
        return s
    if isinstance(v, float):
        raise TypeError("floats are not used: %r" % v)
    return str(v)


def rupees(v):
    return "₹" + fmt(v)


def ordinal(n):
    if 10 <= n % 100 <= 20:
        suf = "th"
    else:
        suf = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return "%d%s" % (n, suf)


_VALUE_OF = []


def value_of(text):
    """The exact value of a line of maths as the lesson checker reads it (scripts/teach/validate.py):
    an independent parser, used as the second way of working an answer out."""
    if not _VALUE_OF:
        import importlib.util
        import os
        here = os.path.dirname(os.path.abspath(__file__))
        path = os.path.normpath(os.path.join(here, "..", "..", "teach", "validate.py"))
        spec = importlib.util.spec_from_file_location("g4b_value_of", path)
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        _VALUE_OF.append(m.value_of)
    return _VALUE_OF[0](text)


# ── Questions ────────────────────────────────────────────────────────────────

def norm(text):
    return re.sub(r"\s+", " ", str(text).replace("−", "-")).strip().lower()


# "a" before a word that starts with a vowel sound. Only these nouns: the single letter a is an
# algebra letter ("a and b") and must stay as it is.
_AN_WORDS = ("aunt", "uncle", "equilateral", "old", "hour", "eight", "eleven")
_AN_RE = re.compile(r"\b([Aa]) (?=(?:%s)\b)" % "|".join(_AN_WORDS))


def articles(x):
    """'a aunt' -> 'an aunt' in every string of x (strings, lists, tuples, dicts)."""
    if isinstance(x, str):
        return _AN_RE.sub(lambda m: m.group(1) + "n ", x)
    if isinstance(x, list):
        return [articles(v) for v in x]
    if isinstance(x, tuple):
        return tuple(articles(v) for v in x)
    if isinstance(x, dict):
        return {k: articles(v) for k, v in x.items()}
    return x


class Q(object):
    """One question as a generator returns it.

    options: the right option first, then distractors, each (text, note) or None (a slip that does
    not work for these numbers). The builder keeps the first three distractors whose text differs
    from every option before it, then places the key.
    """

    def __init__(self, kind, difficulty, text, right, wrong, hints, steps, beats, board=None,
                 check=None, answer_value=None):
        self.kind = kind
        self.difficulty = difficulty
        self.text = articles(text)
        self.right = articles(right)
        self.wrong = articles(wrong)
        self.hints = articles(hints)
        self.steps = articles(steps)
        self.beats = articles(beats)
        self.board = board          # the Living Maths board this type is shaped for, or None
        self.check = check          # teach-lesson check {variable, value}, or None
        self.answer_value = answer_value

    def options(self):
        out = [self.right]
        seen = {norm(self.right[0])}
        for w in self.wrong:
            if w is None:
                continue   # a slip that does not give a usable number for these numbers
            t, n = w
            if norm(t) in seen or re.match(r"^\s*[-−]\s*\d", str(t)):
                continue   # no repeats, and no negative numbers (Grade 4)
            out.append((str(t), n))
            seen.add(norm(t))
            if len(out) == 4:
                break
        if len(out) < 4:
            raise Skip()
        return out


def distinct(*vals):
    """True when the values are all different (used to filter slips that collide)."""
    return len(set(vals)) == len(vals)


# ── Lessons ("Explain it to me") ─────────────────────────────────────────────

def W(lid, text, tone=None, label=False):
    op = {"op": "write", "id": lid, "text": text}
    if tone:
        op["tone"] = tone
    if label:
        op["label"] = True
    return op


def MARK(line, text, shape="circle", nth=None):
    t = {"text": text}
    if nth:
        t["nth"] = nth
    return {"op": "mark", "line": line, "target": t, "shape": shape}


def NOTE(line, target, text, place=None):
    op = {"op": "note", "line": line, "target": {"text": target}, "text": text}
    if place:
        op["place"] = place
    return op


def STRIKE(line, target, note=None):
    op = {"op": "strike", "line": line, "target": {"text": target}}
    if note:
        op["note"] = note
    return op


def BOTH(line, text):
    return {"op": "both", "line": line, "text": text}


def DIVIDE(line, by):
    return {"op": "divide", "line": line, "by": str(by)}


def beat(say, *ops, **kw):
    b = {"say": say}
    if ops:
        b["board"] = list(ops)
    if kw.get("ask"):
        b["ask"] = kw["ask"]
    return b


def choose(right, others, if_not):
    """An ask with the right choice first; build.py rotates it to a stable place."""
    choices = [right] + [o for o in others if o != right]
    return {"kind": "choose", "choices": choices[:4], "answer": 0, "ifNot": if_not}


THINK = {"kind": "think"}


def rotate_asks(qid, beats):
    for i, b in enumerate(beats):
        ask = b.get("ask")
        if not ask or ask.get("kind") != "choose":
            continue
        right = ask["choices"][ask["answer"]]
        k = int(hashlib.sha256(("%s|%d" % (qid, i)).encode()).hexdigest()[:6], 16) % len(ask["choices"])
        ask["choices"] = ask["choices"][k:] + ask["choices"][:k]
        ask["answer"] = ask["choices"].index(right)


# ── Speech (narration) ───────────────────────────────────────────────────────

_UNITS = [
    (r"sq\.?\s*cm", "square centimetres"), (r"sq\.?\s*m", "square metres"),
    (r"km", "kilometres"), (r"hm", "hectometres"), (r"dam", "decametres"), (r"dm", "decimetres"),
    (r"cm", "centimetres"), (r"mm", "millimetres"), (r"m", "metres"),
    (r"kl", "kilolitres"), (r"hl", "hectolitres"), (r"dal", "decalitres"), (r"dl", "decilitres"),
    (r"cl", "centilitres"), (r"ml", "millilitres"), (r"l", "litres"),
    (r"kg", "kilograms"), (r"hg", "hectograms"), (r"dag", "decagrams"), (r"dg", "decigrams"),
    (r"cg", "centigrams"), (r"mg", "milligrams"), (r"g", "grams"),
    (r"h", "hours"), (r"min", "minutes"), (r"s", "seconds"),
]


def speak(text):
    """Printed text as the voice should say it. Keeps every number, in order."""
    s = text or ""
    s = s.replace("²", " squared")
    s = re.sub(r"₹\s*([\d,]+(?:\.\d+)?)", r"\1 rupees", s)
    s = re.sub(r"(\d)\s*%", r"\1 percent", s)
    s = re.sub(r"(\d)\s*°", r"\1 degrees", s)
    s = re.sub(r"(\d)\s*:\s*(\d\d)\s*(a\.m\.|p\.m\.|am|pm)", lambda m: "%s %s %s" % (m.group(1), m.group(2), "a m" if m.group(3).startswith("a") else "p m"), s)
    s = re.sub(r"\b(a\.m\.|am)(?=[\s,.;?!)]|$)", "a m", s)
    s = re.sub(r"\b(p\.m\.|pm)(?=[\s,.;?!)]|$)", "p m", s)
    s = re.sub(r"(\d)\s*:\s*(\d)", r"\1 is to \2", s)
    for pat, word in _UNITS:
        s = re.sub(r"(\d\)?)\s*" + pat + r"(?![A-Za-z])", r"\1 " + word, s)
        s = re.sub(r"\?\s*" + pat + r"(?![A-Za-z])", "? " + word, s)
    s = re.sub(r"(\d)([a-z])\b", r"\1 \2", s)
    s = re.sub(r"(\d)([a-z])\b", r"\1 \2", s)
    s = re.sub(r"(\d+)\s*/\s*(\d+)", r"\1 over \2", s)
    s = s.replace("×", " times ").replace("÷", " divided by ").replace("+", " plus ")
    s = s.replace("=", " equals ").replace("−", " minus ").replace("□", " blank ").replace("___", " blank ").replace("__", " blank ").replace("★", " star ")
    s = s.replace("<", " is less than ").replace(">", " is greater than ")
    s = re.sub(r"(\d)\s*-\s*(?=\d)", r"\1 minus ", s)
    s = re.sub(r"\(", " ", s)
    s = re.sub(r"\)", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([.,?!:;])", r"\1", s)
    return s
