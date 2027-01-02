"""Shared kit for the Release 4.1 Grade 4 authoring pass (writer A).

Writer A's topics: gr4_numbers, gr4_factors, gr4_fractions, gr4_operations, gr4_decimals, gr4_squares.
Ids are G4B_<TOPIC>_nnn; the source is 'g4_authored', like the G4A_ rows.

Every question is made by a generator function in one of the t_*.py files. A generator computes
its answer with exact arithmetic (int or fractions.Fraction), works it out a second way and
asserts the two agree, builds three wrong choices from named slips (each with a kind note that
says which slip gives it and writes the slip's sum, made with slip(); a number from the question
is named as such; a nearby number no slip gives gets a "Check it: ..." note with a true sum), and
writes the three hints, the worked steps and the "Explain it to
me" lesson from the same numbers. build.py checks everything again and writes the bank rows,
the lessons (data/teach/parts/g4b-<topic>.json) and the narration (data/question-speech/parts-g4).

Nothing here is typed by eye: every number in a question, choice, hint, step or lesson line comes
from the generator's own arithmetic.
"""
import hashlib
import importlib.util
import math
import os
import re
from fractions import Fraction as F

# The rule for wrong-option notes (scripts/authoring/g4_notes.py). A wrong option from a named slip
# is made with slip(made, note, show): its number is the value of the slip's arithmetic `made`, and
# "{sum}" in the note becomes "made = value", so the note always writes the sum that gives it.
_notes_spec = importlib.util.spec_from_file_location(
    "g4a_g4_notes", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "g4_notes.py"))
_notes = importlib.util.module_from_spec(_notes_spec)
_notes_spec.loader.exec_module(_notes)
slip = _notes.slip
plain = _notes.plain

# ── Numbers ──────────────────────────────────────────────────────────────────


def pf(n):
    """Prime factors of n, smallest first: 60 -> [2, 2, 3, 5]."""
    out, d = [], 2
    while d * d <= n:
        while n % d == 0:
            out.append(d)
            n //= d
        d += 1
    if n > 1:
        out.append(n)
    return out


def is_prime(n):
    return n > 1 and pf(n) == [n]


def factors(n):
    return [d for d in range(1, n + 1) if n % d == 0]


def factor_pairs(n):
    return [(d, n // d) for d in range(1, n + 1) if n % d == 0 and d * d <= n]


def gcd(a, b):
    return math.gcd(a, b)


def lcm(a, b):
    return a * b // math.gcd(a, b)


def shared_primes(a, b):
    fb = pf(b)
    out = []
    for p in pf(a):
        if p in fb:
            fb.remove(p)
            out.append(p)
    return out


def lcm_primes(a, b):
    """Each prime the most times it appears in a or b, smallest first."""
    fa, fb = pf(a), pf(b)
    out = []
    for p in sorted(set(fa) | set(fb)):
        out += [p] * max(fa.count(p), fb.count(p))
    return out


def prod(xs):
    r = 1
    for x in xs:
        r *= x
    return r


def isqrt_exact(n):
    r = math.isqrt(n)
    return r if r * r == n else None


def digits(n):
    return [int(c) for c in str(n)]


def digit_sum(n):
    return sum(digits(n))


# ── Writing numbers ──────────────────────────────────────────────────────────


def ind(n):
    """Indian grouping: 702459 -> '7,02,459'; 4572 -> '4,572'; below 1000 plain."""
    s = str(n)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts + [tail])


def dec(x, places=None):
    """A Fraction with a finite decimal as text: F(245,100) -> '2.45'. places pads with zeros."""
    x = F(x)
    neg = x < 0
    x = abs(x)
    n, d = x.numerator, x.denominator
    k = next((k for k in range(13) if (10 ** k) % d == 0), None)
    assert k is not None, "not a finite decimal: %s" % x
    v = n * (10 ** k // d)
    s = str(v).rjust(k + 1, "0")
    out = s[:-k] + "." + s[-k:] if k else s
    if places is not None:
        if "." not in out:
            out += "." + "0" * places
        else:
            a, b = out.split(".")
            assert len(b) <= places, (out, places)
            out = a + "." + b.ljust(places, "0")
    return ("-" if neg else "") + out


def money(x):
    """₹ with paise: F(4550,100) -> '₹45.50'; whole rupees -> '₹60'."""
    x = F(x)
    return "₹" + (str(x.numerator) if x.denominator == 1 else dec(x, 2))


def frac(x):
    """A Fraction as a/b, a whole number as n."""
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else "%d/%d" % (x.numerator, x.denominator)


def mixed(x):
    """A Fraction as a mixed number '6 15/19', or a/b when below 1, or a whole number."""
    x = F(x)
    w = x.numerator // x.denominator
    r = x - w
    if r == 0:
        return str(w)
    if w == 0:
        return frac(r)
    return "%d %d/%d" % (w, r.numerator, r.denominator)


def times(nums):
    return " × ".join(str(n) for n in nums)


def say_times(nums):
    return " times ".join(str(n) for n in nums)


def say_list(items, last="and"):
    items = [str(i) for i in items]
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " %s " % last + items[-1]


def ordinal(n):
    if 10 <= n % 100 <= 20:
        return "%dth" % n
    return "%d%s" % (n, {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th"))


WORDS = {0: "zero", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten"}


def pick(key, options):
    """A stable choice from a few options, by a hash of key."""
    h = int(hashlib.md5(key.encode("utf-8")).hexdigest(), 16)
    return options[h % len(options)]


def _nums(text):
    return {F(m) for m in re.findall(r"\d+(?:\.\d+)?", text.replace(",", ""))}


def similar(avoid, *cands):
    """The first worked example (a hint) that does not contain any number in avoid."""
    bad = {F(str(a).replace(",", "")) for a in avoid}
    bad = {x for x in bad if x >= 10 or x.denominator != 1}   # as scripts/fixes/check.py answer_numbers
    for c in cands:
        if not (_nums(c) & bad):
            return c
    raise AssertionError(("every example contains the answer", avoid))


# ── A question ───────────────────────────────────────────────────────────────


class Q:
    """One question, as a generator returns it.

    wrong: three (choice text, note) pairs; each note kindly names the slip that gives the choice.
    steps: list of (text, latex) pairs (latex may be "").
    beats: the lesson (list of beat dicts); check: optional {"variable", "value"}.
    answer_check: optional function(option text) -> bool that is True for exactly one option
    (for "which of these" questions); build.py asserts it.
    """

    def __init__(self, qtype, diff, text, answer, wrong, right_note, hints, steps, beats, check=None, answer_check=None):
        assert diff in ("Easy", "Medium", "Hard"), diff
        assert len(wrong) == 3, (qtype, wrong)
        assert len(hints) == 3, qtype
        self.qtype, self.diff, self.text, self.answer = qtype, diff, text, str(answer)
        self.wrong = [(str(a), b) for a, b in wrong]
        self.right_note, self.hints, self.steps, self.beats = right_note, hints, steps, beats
        self.check, self.answer_check = check, answer_check
        texts = [self.answer] + [w for w, _ in self.wrong]
        assert len(set(texts)) == 4, ("options not distinct", qtype, texts)
        norm = [re.sub(r"[\s,₹]", "", t) for t in texts]
        assert len(set(norm)) == 4, ("options the same once spaces and commas go", qtype, texts)


# ── Lesson (teach script) helpers: plain dicts in the shape of src/lib/teach/types.ts ──


def W(id, text, tone=None):
    op = {"op": "write", "id": id, "text": text}
    if tone:
        op["tone"] = tone
    return op


def LB(id, text, tone=None):
    op = {"op": "write", "id": id, "text": text, "label": True}
    if tone:
        op["tone"] = tone
    return op


def GIVEN(id, text):
    return LB(id, text, "given")


def GIVENM(id, text):
    return W(id, text, "given")


def ANS(id, text):
    return LB(id, text, "answer")


def ANSM(id, text):
    return W(id, text, "answer")


def T(text, nth=1):
    t = {"text": str(text)}
    if nth != 1:
        t["nth"] = nth
    return t


def token_targets(line_text, values):
    """Targets for whole-number tokens on a line, in order, with the nth that lands on each one.

    values: the numbers (as ints or strings) to point at, in the order they appear on the line;
    a repeated value points at its next occurrence. '2' inside '120' is skipped, but counted
    for nth (the checker and the board count raw text matches).
    """
    out, start = [], 0
    for v in values:
        v = str(v)
        m = None
        for mm in re.finditer(r"(?<![\d.,])(?<![\d][.,])%s(?!\d)(?![.,]\d)" % re.escape(v), line_text):
            if mm.start() >= start:
                m = mm
                break
        assert m is not None, (line_text, v)
        nth = line_text[:m.start()].count(v) + 1
        out.append(T(v, nth))
        start = m.end()
    return out


def CIRC(line, text, nth=1):
    return {"op": "mark", "line": line, "target": T(text, nth), "shape": "circle"}


def UL(line, text, nth=1):
    return {"op": "mark", "line": line, "target": T(text, nth), "shape": "underline"}


def BOX(line, text, nth=1):
    return {"op": "mark", "line": line, "target": T(text, nth), "shape": "box"}


def STRIKE(line, target, note=None, nth=1):
    op = {"op": "strike", "line": line, "target": T(target, nth)}
    if note:
        op["note"] = note
    return op


def NOTE(line, target, text, place=None, nth=1):
    op = {"op": "note", "line": line, "target": T(target, nth), "text": text}
    if place:
        op["place"] = place
    return op


def GROUP(line, targets, label=None):
    op = {"op": "group", "line": line, "targets": [t if isinstance(t, dict) else T(t) for t in targets]}
    if label:
        op["label"] = label
    return op


def FIG(id, spec):
    return {"op": "figure", "id": id, "spec": spec}


def B(say, *ops):
    beat = {"say": say}
    if ops:
        beat["board"] = list(ops)
    return beat


def ASK(key, say, right, others, if_not, *ops):
    """A 'choose' beat. The right choice lands at a stable, varying place."""
    n = len(others) + 1
    at = pick(key + "|ask|" + say[:30], list(range(n)))
    choices = [str(o) for o in others]
    choices.insert(at, str(right))
    assert len(set(choices)) == len(choices), (key, choices)
    beat = {"say": say, "ask": {"kind": "choose", "choices": choices, "answer": at, "ifNot": if_not}}
    if ops:
        beat["board"] = list(ops)
    return beat


def THINK(say, *ops):
    beat = {"say": say, "ask": {"kind": "think"}}
    if ops:
        beat["board"] = list(ops)
    return beat


# ── Narration: print to speech ───────────────────────────────────────────────

_UNIT_WORDS = [
    (r"(\d)\s*cm\b", r"\1 centimetres"), (r"(\d)\s*mm\b", r"\1 millimetres"), (r"(\d)\s*km\b", r"\1 kilometres"),
    (r"(\d)\s*kg\b", r"\1 kilograms"), (r"(\d)\s*ml\b", r"\1 millilitres"), (r"(\d)\s*g\b", r"\1 grams"),
    (r"(\d)\s*m\b", r"\1 metres"), (r"(\d)\s*l\b", r"\1 litres"),
]


def spoken(text):
    """Speakable words for a printed line. Keeps every number, in order (the speech checker's rule)."""
    s = text or ""
    s = s.replace("HCF", "H C F").replace("LCM", "L C M")
    s = re.sub(r"₹\s*([\d,]+(?:\.\d+)?)", r"\1 rupees", s)
    s = s.replace("★/", "star over ").replace("□/", "blank over ").replace("?/", "blank over ")
    # Mixed numbers, then fractions.
    s = re.sub(r"(\d+) (\d+)/(\d+)", r"\1 and \2 over \3", s)
    s = re.sub(r"(\d+)\s*/\s*(\d+)", r"\1 over \2", s)
    s = re.sub(r"([A-Za-z])/(\d+)", r"\1 over \2", s)
    s = s.replace("²", " squared")
    for pat, rep in _UNIT_WORDS:
        s = re.sub(pat, rep, s)
    s = s.replace("×", " times ").replace("÷", " divided by ").replace("+", " plus ").replace("=", " equals ")
    s = s.replace("−", " minus ").replace("≠", " is not equal to ")
    s = s.replace("<", " is less than ").replace(">", " is greater than ")
    s = s.replace("★", " star ").replace("□", " blank ")
    s = s.replace("[", " open bracket ").replace("]", " close bracket ")
    s = s.replace("{", " open bracket ").replace("}", " close bracket ")
    s = s.replace("(", " open bracket ").replace(")", " close bracket ")
    s = s.replace("&", " and ").replace("%", " percent")
    s = re.sub(r"(\d)\s*-\s*(\d)", r"\1 minus \2", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([.,?!:;])", r"\1", s)
    return s
