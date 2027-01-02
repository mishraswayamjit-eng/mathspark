"""Worked steps and mistake notes for the generated Grade 5 questions that have none.

    python -X utf8 scripts/fixes/g5_var_steps.py            # check everything, show what would change
    python -X utf8 scripts/fixes/g5_var_steps.py --write    # ... then write the bank
    python -X utf8 scripts/fixes/g5_var_steps.py --show <question id>

Which questions: Grade 5 rows with source `auto_generated_v2` (ids VAR_G5_vary_*), about ten
templates, served with good hints but no step-by-step solution and no note for any option; and
the one past-paper row IPM2020_G5_Q01, which also had no hints.

For each row:
  1. the question is read with a strict pattern for its template (re.fullmatch), the answer is
     computed with exact arithmetic (integers and Fraction), and it must equal the keyed option
     text exactly. A row that does not read, or whose key differs, is left alone and listed;
  2. steps are written only where the row has none. Their wording is the computed solution the
     practice screen's picture pane already shows for these rows (scripts/figures/templated.py),
     re-derived here on its own, so the narration already written for them still fits;
  3. notes are written only where all four are empty: for each other option, the slip that gives
     that number when one can be named (supplementary for complementary, adding before
     multiplying, forgetting to halve, perimeter for area, LCM for HCF, one year's interest, adding
     tops and bottoms...), otherwise a true check that points back to the method. The keyed
     option's note says why it works. A note for another option never states the answer (the
     app's note gate, src/lib/kindNote.ts, hides one that does while the question is open);
  4. nothing else on the row changes.

Every step passes scripts/fixes/check.py's step rules (true arithmetic, last step states the
answer, no filler, tone). Every note passes the same arithmetic and tone checks and a mirror of
the app's note gate. Running it again changes nothing.

After --write, rebuild what reads the bank's steps:
    python -X utf8 scripts/figures/templated.py && python -X utf8 scripts/figures/validate.py --build
    python -X utf8 scripts/speech/topics/arithmetic.py && python -X utf8 scripts/speech/validate.py --build
"""
import argparse
import collections
import io
import json
import math
import os
import re
import sys
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from check import ROOT, bank, check_entry, false_arithmetic  # noqa: E402

FIGURES = os.path.join(ROOT, "src", "data", "questionFigures", "figures.json")
IPM_ID = "IPM2020_G5_Q01"
LETTERS = "ABCD"

M = re.fullmatch


class NoMatch(Exception):
    """The question does not read as its template: leave it alone."""


class KeyMismatch(Exception):
    """The computed answer is not the keyed option: leave it alone and report it."""


# ── Small helpers ────────────────────────────────────────────────────────────

def n(x):
    """A number as a child writes it: 12, 31.5, never 12.0."""
    x = Fraction(x)
    if x.denominator == 1:
        return str(x.numerator)
    if (x * 10).denominator == 1 or (x * 100).denominator == 1:
        return ("%.2f" % float(x)).rstrip("0").rstrip(".")
    raise ValueError("not a short decimal: %s" % x)


def frac_text(x):
    x = Fraction(x)
    return str(x.numerator) if x.denominator == 1 else "%d/%d" % (x.numerator, x.denominator)


def listed(values):
    return ", ".join(str(v) for v in values)


def factors(x):
    return [d for d in range(1, x + 1) if x % d == 0]


def options(q):
    return [o["text"] if isinstance(o, dict) else str(o) for o in q["options"]]


def keyed_text(q):
    return options(q)[LETTERS.index(q["correctAnswer"])]


def need_key(q, text):
    if keyed_text(q).strip() != text:
        raise KeyMismatch("computed %r, key %s is %r" % (text, q["correctAnswer"], keyed_text(q)))


def value_of(text, pattern):
    """The number in an option, read with the template's own option pattern, or None."""
    m = M(pattern, text.strip())
    if not m:
        return None
    return Fraction(m.group(1))


# ── The note gate (a mirror of src/lib/kindNote.ts) ──────────────────────────

FORBIDDEN = re.compile(r"\b(?:wrong\w*|incorrect\w*|error\w*|erroneous\w*|fail\w*)\b", re.I)
THIRD_PERSON = re.compile(r"\b(?:students?|learners?|pupils?)\b|\b(?:the|a|this|that)\s+child\b", re.I)
DRAFTING = re.compile(r"\bwait\b|\blet me\b|\brecalculat\w*|\bactually\b|\bmore likely\b|\bhmm+\b|\btodo\b|\?\?|\bcheck this\b", re.I)
GIVES_AWAY = re.compile(r"\b(?:correct\w*|right answer|the answer|answer is|answer was|answer should|answer would)\b", re.I)
NOTE_NUMBER = re.compile(r"\d+(?:[.,/]\d+)*")
NOTE_MAX = 300


def note_numbers(text):
    return {t.replace(",", "") for t in NOTE_NUMBER.findall(text)}


def note_problems(note, answer_text, keyed):
    """What makes a note unfit to write at all (tone, length, a false sum): [] when it is fine."""
    out = []
    if not note.strip():
        out.append("empty")
    if len(note) > NOTE_MAX:
        out.append("longer than %d characters" % NOTE_MAX)
    if FORBIDDEN.search(note):
        out.append("a word the tone rule bans")
    if THIRD_PERSON.search(note):
        out.append("written about the child")
    if DRAFTING.search(note):
        out.append("reads like drafting")
    for bad in false_arithmetic(note):
        out.append("sum not true: %s" % bad)
    if keyed:
        return out
    if GIVES_AWAY.search(note):
        out.append("words that give the answer away")
    return out


def reveals(note, answer_text):
    """True when the app's gate would hide this note until the answer is on screen (it has a number of the answer)."""
    return bool(note_numbers(answer_text) & note_numbers(note))


# ── A solution: steps, notes, and which slip each note names ─────────────────

class Solution:
    def __init__(self, template, steps, notes, kinds, one_step):
        self.template = template   # a short name for the report
        self.steps = steps         # step texts
        self.notes = notes         # {letter: note}
        self.kinds = kinds         # {letter: slip name, "general", or "keyed"}
        self.one_step = one_step   # a single step of working: below Grade 5 level on its own


def as_list(notes):
    return [notes] if isinstance(notes, str) else [x for x in notes if x]


def pick(candidates, answer_text):
    """The first note that is fit to write and keeps the answer hidden; failing that, the first fit one."""
    fit = [c for c in candidates if not note_problems(c, answer_text, False)]
    hidden = [c for c in fit if not reveals(c, answer_text)]
    if hidden:
        return hidden[0]
    if fit:
        return fit[0]
    return candidates[0] if candidates else ""


def build_notes(q, pattern, answer, keyed_note, slips, general):
    """Notes for the four options.

    `slips` is a list of (name, value, note or [notes]) in order of preference; `general(v)` gives
    the note (or notes) for a value no slip gives. The first slip whose value is the option's value
    names it. Of several notes, the first that does not state the answer is used.
    """
    notes, kinds = {}, {}
    answer_text = keyed_text(q)
    for i, text in enumerate(options(q)):
        letter = LETTERS[i]
        if letter == q["correctAnswer"]:
            notes[letter], kinds[letter] = keyed_note, "keyed"
            continue
        v = value_of(text, pattern)
        if v is None:
            raise NoMatch("option %s does not read: %r" % (letter, text))
        if v == answer:
            raise KeyMismatch("option %s has the same value as the key" % letter)
        chosen = None
        for name, value, note in slips:
            if value is not None and value == v:
                chosen = (name, pick(as_list(note), answer_text))
                break
        if chosen is None:
            chosen = ("general", pick(as_list(general(v)), answer_text))
        kinds[letter], notes[letter] = chosen
    return notes, kinds


# ── Template: complementary and supplementary angles ─────────────────────────

ANGLE_OPT = r"(\d+)°"


def t_angles(q):
    m = M(r"Find the (supplementary|complementary) angle of (\d+)°\.", q["questionText"].strip())
    if not m:
        raise NoMatch("not an angle pair")
    word, a = m.group(1), int(m.group(2))
    whole = 180 if word == "supplementary" else 90
    if not 0 < a < whole:
        raise NoMatch("angle out of range")
    ans = whole - a
    need_key(q, "%d°" % ans)
    shape = "a straight line" if whole == 180 else "a right angle"
    steps = [
        "%s angles fit together to make %s. So the two angles add up to %d°." % (word.capitalize(), shape, whole),
        "Take away the angle you know: %d° − %d° = %d°. The %s angle is %d°." % (whole, a, ans, word, ans),
    ]
    keyed = "Yes! %d° − %d° = %d°, and %d° + %d° = %d°, %s." % (whole, a, ans, a, ans, whole, shape)
    slips = [("the angle in the question", a,
              "This is the angle you started with. The question asks for its partner: the angle that joins %d° to make %s." % (a, shape))]
    if word == "complementary":
        slips.append(("supplementary instead of complementary", 180 - a,
                      ["This is the supplementary angle: %d° + %d° = 180°, a straight line. Complementary angles make a right angle, 90°." % (a, 180 - a),
                       "This is the supplementary angle: together the two angles would make a straight line, 180°. Complementary angles make a right angle, 90°."]))
    else:
        if a < 90:
            slips.append(("complementary instead of supplementary", 90 - a,
                          "This is the complementary angle: %d° + %d° = 90°, a right angle. Supplementary angles make a straight line, 180°." % (a, 90 - a)))
        if a > 90:
            slips.append(("used 90° instead of 180°", a - 90,
                          "This works with 90° instead of 180°: %d° − 90° = %d°. Supplementary angles make a straight line, which is 180°." % (a, a - 90)))
    if a % 10:
        # Taking a number with ones away from a whole number of tens needs a borrowed ten.
        slips.append(("borrowed a ten but kept it", ans + 10,
                      ["Check it: %d° + %d° = %d°, which is 10° more than %d°. When you borrow a ten to take away the ones, remember the tens go down by one." % (a, ans + 10, a + ans + 10, whole),
                       "Check it: this angle and the one in the question make %d°, which is 10° more than %d°. When you borrow a ten to take away the ones, remember the tens go down by one." % (a + ans + 10, whole)]))

    def general(v):
        total = a + v
        side = "more" if total > whole else "less"
        return ["Check it: %d° + %d° = %d°, which is %d° %s than %d°. Take %d away from %d again, one place at a time." % (
            a, v, total, abs(total - whole), side, whole, a, whole),
                "Check it: this angle and the one in the question make %d°, which is %d° %s than %d°. Take away again, one place at a time." % (
            total, abs(total - whole), side, whole)]

    notes, kinds = build_notes(q, ANGLE_OPT, ans, keyed, slips, general)
    return Solution("angles: %s" % word, steps, notes, kinds, one_step=True)


# ── Template: ax + b = c ─────────────────────────────────────────────────────

INT_OPT = r"(\d+)"


def t_equation(q):
    m = M(r"Find the value of x: (\d+)x \+ (\d+) = (\d+)", q["questionText"].strip())
    if not m:
        raise NoMatch("not ax + b = c")
    a, b, c = (int(g) for g in m.groups())
    if a < 2 or c <= b or (c - b) % a:
        raise NoMatch("does not divide exactly")
    x = (c - b) // a
    need_key(q, str(x))
    steps = [
        "Think of a balance: %dx + %d on one side and %d on the other. It stays level as long as you do the same thing to both sides." % (a, b, c),
        "Take %d away from both sides: %d − %d = %d. Now %dx = %d." % (b, c, b, c - b, a, c - b),
        "%dx means %d times x. Divide both sides by %d: %d ÷ %d = %d. So x = %d." % (a, a, a, c - b, a, x, x),
    ]
    keyed = "Yes! Put it back in: %d × %d + %d = %d, which matches." % (a, x, b, c)
    slips = [
        ("forgot to divide", c - b,
         ["Taking %d away from %d is the right first move, but that gives %dx: %d lots of x. One more step: divide by %d to find one x." % (b, c, a, a, a),
          "Taking %d away from %d is the right first move, but that gives several lots of x, not one. One more step: divide to find one x." % (b, c),
          "Taking away is the right first move, but that gives several lots of x, not one. One more step: divide to find one x."]),
        ("the number added", b,
         "This is the number that was added to %dx. x is the hidden number that gets multiplied by %d." % (a, a)),
        ("the number x is multiplied by", a,
         "This is the number x is multiplied by. x is the hidden number itself: undo the + %d, then undo the × %d." % (b, a)),
        ("added instead of taking away", Fraction(c + b, a),
         "This adds %d to %d. To undo + %d, take %d away from both sides instead, then divide by %d." % (b, c, b, b, a)),
    ]

    def general(v):
        got = a * v + b
        return ["Put it back in: %d × %s + %d = %s, not %d. Take %d away from %d first, then divide by %d." % (
            a, n(v), b, n(got), c, b, c, a),
                "Put %s in for x: the left side comes to %s, not %d. Take %d away from %d first, then divide." % (n(v), n(got), c, b, c),
                "Put %s in for x: the left side does not come to %d. Take %d away from %d first, then divide." % (n(v), c, b, c),
                "Put %s in for x: the left side does not come to %d. Undo the adding first, then the multiplying." % (n(v), c)]

    notes, kinds = build_notes(q, INT_OPT, x, keyed, slips, general)
    return Solution("equation: ax + b = c", steps, notes, kinds, one_step=False)


# ── Template: a + b × c − d ──────────────────────────────────────────────────

def t_bodmas(q):
    m = M(r"Simplify: (\d+) \+ (\d+) × (\d+) − (\d+)", q["questionText"].strip())
    if not m:
        raise NoMatch("not a + b × c − d")
    a, b, c, d = (int(g) for g in m.groups())
    ans = a + b * c - d
    need_key(q, str(ans))
    steps = [
        "Multiplying comes before adding and taking away. So work out %d × %d first: %d × %d = %d." % (b, c, b, c, b * c),
        "Now the sum reads %d + %d − %d. Work from left to right: %d + %d = %d." % (a, b * c, d, a, b * c, a + b * c),
        "Last, %d − %d = %d. The answer is %d." % (a + b * c, d, ans, ans),
    ]
    keyed = "Yes! %d × %d comes first, then %d + %d − %d from left to right." % (b, c, a, b * c, d)
    slips = [
        ("added before multiplying", (a + b) * c - d,
         "This adds first: %d + %d = %d, then multiplies by %d. Multiplying comes before adding, so start with %d × %d." % (a, b, a + b, c, b, c)),
        ("took away before multiplying", a + b * (c - d) if c > d else None,
         "This takes away first: %d − %d = %d, then multiplies by %d. Multiplying comes first, then add and take away from left to right." % (c, d, c - d, b)),
        ("did the adding and taking away first", (a + b) * (c - d) if c > d else None,
         "This does %d + %d and %d − %d first, then multiplies. Multiplying comes before adding and taking away, so start with %d × %d." % (a, b, c, d, b, c)),
        ("added the last number", a + b * c + d,
         "The multiplying is done first, well done, but the last number is taken away, not added. Look at the sign before %d." % d),
        ("left out the last number", a + b * c,
         "The multiplying is done first, well done, but the − %d at the end is still waiting. Take it away too." % d),
        ("left out the first number", b * c - d,
         "The multiplying is done first, well done, but the %d at the start has been left out. Add it on too." % a),
    ]

    def general(v):
        return "%s is %s what %d + %d × %d − %d makes. Start with the multiplying, %d × %d, then add and take away from left to right." % (
            n(v), than(v, ans), a, b, c, d, b, c)

    notes, kinds = build_notes(q, INT_OPT, ans, keyed, slips, general)
    return Solution("bodmas: a + b × c − d", steps, notes, kinds, one_step=False)


# ── Template: area and perimeter ─────────────────────────────────────────────

NUM = r"(\d+(?:\.\d+)?)"
SQ_OPT = r"(\d+(?:\.\d+)?) sq\. cm"
CM_OPT = r"(\d+(?:\.\d+)?) cm"


def close_to(v, target):
    return abs(v - target) * 10 <= target


def than(v, target):
    """'a little more than', 'less than' ...: how v sits beside the true value, without saying that value."""
    word = "more" if v > target else "less"
    return ("a little %s than" if close_to(v, target) else "%s than") % word


def t_area(q):
    text = q["questionText"].strip()
    m = M(r"Find the (area|perimeter) of a rectangle with length %s cm and breadth %s cm\." % (NUM, NUM), text)
    if m:
        kind, l, b = m.group(1), Fraction(m.group(2)), Fraction(m.group(3))
        return rect(q, kind, l, b)
    m = M(r"Find the (area|perimeter) of a square with side %s cm\." % NUM, text)
    if m:
        return square(q, m.group(1), Fraction(m.group(2)))
    m = M(r"Find the area of a triangle with base %s cm and height %s cm\." % (NUM, NUM), text)
    if m:
        return triangle(q, Fraction(m.group(1)), Fraction(m.group(2)))
    raise NoMatch("not a rectangle, square or triangle")


def across_down(l, b):
    return max(l, b), min(l, b)


def rect(q, kind, l, b):
    if kind == "area":
        ans = l * b
        need_key(q, "%s sq. cm" % n(ans))
        across, down = across_down(l, b)
        steps = [
            "Area is the space inside the shape, counted in unit squares. There are %s squares in each row and %s rows, so area = length × breadth." % (n(across), n(down)),
            "Multiply: %s × %s = %s. The area of the rectangle is %s sq. cm." % (n(l), n(b), n(ans), n(ans)),
        ]
        keyed = "Yes! Area = length × breadth: %s × %s = %s sq. cm." % (n(l), n(b), n(ans))
        slips = [
            ("perimeter instead of area", 2 * (l + b),
             "This is the perimeter, the distance round the edge: %s + %s + %s + %s. Area is the space inside, so multiply length × breadth." % (n(l), n(b), n(l), n(b))),
            ("added length and breadth", l + b,
             "This adds the length and the breadth: %s + %s = %s. Area counts the squares inside, so multiply %s × %s." % (n(l), n(b), n(l + b), n(l), n(b))),
            ("doubled the area", 2 * l * b,
             "This is twice the area. Length × breadth already counts every square inside once, so there is no need to double it."),
        ]

        def general(v):
            return "%s sq. cm is %s %s × %s. Multiply the length by the breadth again, one part at a time." % (n(v), than(v, ans), n(l), n(b))

        notes, kinds = build_notes(q, SQ_OPT, ans, keyed, slips, general)
        return Solution("area of a rectangle", steps, notes, kinds, one_step=True)

    ans = 2 * (l + b)
    need_key(q, "%s cm" % n(ans))
    steps = [
        "The perimeter is the distance all the way round the edge. A rectangle has 2 lengths and 2 breadths.",
        "Add one length and one breadth: %s + %s = %s cm. That is halfway round." % (n(l), n(b), n(l + b)),
        "Double it to go all the way round: 2 × %s = %s cm. The perimeter is %s cm." % (n(l + b), n(ans), n(ans)),
    ]
    keyed = "Yes! Round the edge: %s + %s + %s + %s = %s cm." % (n(l), n(b), n(l), n(b), n(ans))
    slips = [
        ("area instead of perimeter", l * b,
         "This is the area, %s × %s: the space inside. The perimeter is the distance round the edge, so add up all four sides." % (n(l), n(b))),
        ("went only halfway round", l + b,
         "This is one length and one breadth: only halfway round. Double it to go all the way round the rectangle."),
        ("went round twice", 4 * (l + b),
         "This goes round the rectangle twice. Once round is 2 lengths and 2 breadths: %s + %s + %s + %s." % (n(l), n(b), n(l), n(b))),
    ]

    def general(v):
        return "Go round the edge: %s + %s + %s + %s. Those four sides do not add up to %s cm, so add them again carefully." % (
            n(l), n(b), n(l), n(b), n(v))

    notes, kinds = build_notes(q, CM_OPT, ans, keyed, slips, general)
    return Solution("perimeter of a rectangle", steps, notes, kinds, one_step=False)


def square(q, kind, s):
    if kind == "area":
        ans = s * s
        need_key(q, "%s sq. cm" % n(ans))
        steps = [
            "Area is the space inside the shape. In a square the length and the breadth are the same, so area = side × side.",
            "Multiply: %s × %s = %s. The area of the square is %s sq. cm." % (n(s), n(s), n(ans), n(ans)),
        ]
        keyed = "Yes! Area = side × side: %s × %s = %s sq. cm." % (n(s), n(s), n(ans))
        slips = [
            ("perimeter instead of area", 4 * s,
             "This is the perimeter, 4 × %s: the distance round the edge. Area is the space inside, so multiply side × side." % n(s)),
            ("doubled the side", 2 * s,
             "This is 2 × %s. Area is side × side: multiply %s by itself." % (n(s), n(s))),
            ("doubled the area", 2 * s * s,
             "This is twice the area. Side × side already counts every square inside once, so there is no need to double it."),
        ]

        def general(v):
            return "%s sq. cm is %s %s × %s. Multiply the side by itself again, carefully." % (n(v), than(v, ans), n(s), n(s))

        notes, kinds = build_notes(q, SQ_OPT, ans, keyed, slips, general)
        return Solution("area of a square", steps, notes, kinds, one_step=True)

    ans = 4 * s
    need_key(q, "%s cm" % n(ans))
    steps = [
        "The perimeter is the distance all the way round the edge. A square has 4 sides, and they are all the same length.",
        "So multiply the side by 4: 4 × %s = %s cm. The perimeter is %s cm." % (n(s), n(ans), n(ans)),
    ]
    keyed = "Yes! 4 equal sides: 4 × %s = %s cm." % (n(s), n(ans))
    slips = [
        ("area instead of perimeter", s * s,
         "This is the area, %s × %s: the space inside. The perimeter is the distance round the edge: 4 sides of %s cm." % (n(s), n(s), n(s))),
        ("counted only 2 sides", 2 * s,
         "This counts only 2 sides. A square has 4 equal sides, so multiply %s by 4." % n(s)),
        ("went round twice", 8 * s,
         "This goes round the square twice. Once round is 4 sides of %s cm." % n(s)),
    ]

    def general(v):
        return "Go round the edge: %s + %s + %s + %s. Those four sides do not add up to %s cm, so try 4 × %s again." % (
            n(s), n(s), n(s), n(s), n(v), n(s))

    notes, kinds = build_notes(q, CM_OPT, ans, keyed, slips, general)
    return Solution("perimeter of a square", steps, notes, kinds, one_step=True)


def triangle(q, b, h):
    prod = b * h
    ans = prod / 2
    need_key(q, "%s sq. cm" % n(ans))
    steps = [
        "A triangle is half of the rectangle drawn around it. So the area of a triangle is half of base × height.",
        "First multiply the base by the height: %s × %s = %s." % (n(b), n(h), n(prod)),
        "Now take half: %s ÷ 2 = %s. The area of the triangle is %s sq. cm." % (n(prod), n(ans), n(ans)),
    ]
    keyed = "Yes! Half of base × height: %s × %s = %s, and half of that is %s sq. cm." % (n(b), n(h), n(prod), n(ans))
    slips = [
        ("forgot to halve", prod,
         "This is base × height, the area of the whole rectangle around the triangle. The triangle is only half of it, so halve %s." % n(prod)),
        ("added base and height", b + h,
         "This adds the base and the height: %s + %s = %s. For area, multiply them, then take half." % (n(b), n(h), n(b + h))),
        ("doubled instead of halving", 2 * prod,
         "This doubles base × height. A triangle is half of the rectangle around it, so take half instead."),
    ]

    def general(v):
        return "%s sq. cm is %s half of %s × %s. Multiply the base by the height first, then halve it." % (n(v), than(v, ans), n(b), n(h))

    notes, kinds = build_notes(q, SQ_OPT, ans, keyed, slips, general)
    return Solution("area of a triangle", steps, notes, kinds, one_step=False)


# ── Template: a percentage of a quantity ─────────────────────────────────────

DEC_OPT = r"(\d+(?:\.\d+)?)"


def t_percentage(q):
    text = q["questionText"].strip()
    m = M(r"Out of (\d+) students, (\d+)% are girls\. How many girls are there\?", text)
    if m:
        total, p = int(m.group(1)), int(m.group(2))
        form = "girls"
    else:
        m = M(r"A test has (\d+) marks\. A student scored (\d+)%\. How many marks did the student score\?", text)
        if m:
            total, p = int(m.group(1)), int(m.group(2))
            form = "marks"
        else:
            m = M(r"What is (\d+)% of (\d+)\?", text)
            if not m:
                raise NoMatch("not a percentage of a quantity")
            p, total = int(m.group(1)), int(m.group(2))
            form = "plain"
    if not 0 < p < 100:
        raise NoMatch("percentage out of range")
    ans = Fraction(total * p, 100)
    need_key(q, n(ans))
    whole = {"girls": "%d students" % total, "marks": "%d marks" % total, "plain": "number %d" % total}[form]
    close = {"girls": "There are %s girls.", "marks": "The student scored %s marks.", "plain": "The answer is %s."}[form] % n(ans)
    steps = ["%d%% means %d out of every 100. Picture the whole %s as a bar, with %d%% of it shaded." % (p, p, whole, p)]
    if total % 100 == 0:
        one = total // 100
        steps.append("First find 1%%: %d ÷ 100 = %d." % (total, one))
        steps.append("%d%% is %d lots of that: %d × %d = %s. %s" % (p, p, one, p, n(ans), close))
        keyed = "Yes! 1%% of %d is %d, so %d%% is %d × %d = %s." % (total, one, p, one, p, n(ans))
    else:
        steps.append("Multiply by %d, then divide by 100: %d × %d = %d." % (p, total, p, total * p))
        steps.append("%d ÷ 100 = %s. %s" % (total * p, n(ans), close))
        keyed = "Yes! %d × %d = %d, and %d ÷ 100 = %s." % (total, p, total * p, total * p, n(ans))
    rest = {
        "girls": "This counts everyone who is not a girl: %d%% of the %d. The question asks for the %d%% who are girls." % (100 - p, total, p),
        "marks": "This is the marks that were not scored: %d%% of the test. The question asks for the %d%% that was scored." % (100 - p, p),
        "plain": "This is %d%% of %d, the part left over. The question asks for %d%%." % (100 - p, total, p),
    }[form]
    rest_plain = {
        "girls": "This counts everyone who is not a girl. The question asks only for the girls.",
        "marks": "This is the marks that were not scored. The question asks for the marks that were scored.",
        "plain": "This is the part left over, not the part the question asks for.",
    }[form]
    slips = [
        ("the other part (100% − p)", Fraction(total * (100 - p), 100), [rest, rest_plain]),
        ("the percentage itself", Fraction(p) if total != 100 else None,
         "This is the percentage, %d, not the number it stands for. %d%% of %d means %d out of every 100 of them." % (p, p, total, p)),
        ("divided by 10, not 100", Fraction(total * p, 10),
         "This divides by 10 instead of 100. Per cent means out of every 100, so 1%% of %d is %d ÷ 100." % (total, total)),
    ]

    def general(v):
        if total % 100 == 0:
            return ["%s is %s %d%% of %d. Find 1%% first (%d ÷ 100), then multiply it by %d." % (n(v), than(v, ans), p, total, total, p),
                    "%s is %s the part you need. Find 1%% first by dividing by a hundred, then multiply by the percentage." % (n(v), than(v, ans))]
        return ["%s is %s %d%% of %d. Multiply %d by %d, then divide by 100." % (n(v), than(v, ans), p, total, total, p),
                "%s is %s the part you need. Multiply by the percentage, then divide by a hundred." % (n(v), than(v, ans))]

    notes, kinds = build_notes(q, DEC_OPT, ans, keyed, slips, general)
    return Solution("percentage: %s" % form, steps, notes, kinds, one_step=False)


# ── Template: HCF and LCM of two numbers ─────────────────────────────────────

def t_hcf_lcm(q):
    m = M(r"Find the (HCF|LCM) of (\d+) and (\d+)\.", q["questionText"].strip())
    if not m:
        raise NoMatch("not HCF or LCM of two numbers")
    kind, a, b = m.group(1), int(m.group(2)), int(m.group(3))
    if a == b or min(a, b) < 2:
        raise NoMatch("degenerate pair")
    h = math.gcd(a, b)
    l = a * b // h
    small, big = min(a, b), max(a, b)
    if kind == "HCF":
        need_key(q, str(h))
        fa, fb = factors(a), factors(b)
        both = [d for d in fa if d in fb]
        steps = [
            "A factor divides a number exactly. The factors of %d are %s." % (a, listed(fa)),
            "The factors of %d are %s." % (b, listed(fb)),
            "The numbers in both lists are %s. The biggest of these is %d, so the HCF of %d and %d is %d." % (listed(both), h, a, b, h),
        ]
        keyed = "Yes! %d divides both %d and %d exactly, and no bigger number does." % (h, a, b)
        slips = [
            ("LCM instead of HCF", l,
             "This is the LCM, the lowest number both divide into. The HCF is the highest number that divides into both %d and %d." % (a, b)),
            ("multiplied the numbers", a * b,
             "This multiplies %d × %d. The HCF is a factor of both numbers, so it cannot be bigger than %d." % (a, b, small)),
            ("the smaller number", small if small != h else None,
             "%d divides itself, but it does not divide %d exactly. The HCF must divide both numbers." % (small, big)),
            ("the bigger number", big,
             "This is one of the numbers. The HCF must divide both %d and %d, so it cannot be bigger than %d." % (a, b, small)),
        ]

        def general(v):
            v = int(v)
            if v > small:
                return ["%d is bigger than %d. The HCF divides both numbers, so it cannot be bigger than the smaller one. List the factors of both and find the biggest in both lists." % (v, small),
                        "%d is bigger than one of the two numbers. The HCF divides both numbers, so it cannot be bigger than the smaller one." % v]
            if a % v == 0 and b % v == 0:
                return "%d does divide both %d and %d, so it is a common factor, but it is not the highest one. Look for a bigger number in both lists." % (v, a, b)
            miss = a if a % v else b
            return "%d does not divide %d exactly, so it is not a common factor. List the factors of both numbers and find the biggest in both lists." % (v, miss)

        notes, kinds = build_notes(q, INT_OPT, h, keyed, slips, general)
        return Solution("HCF of two numbers", steps, notes, kinds, one_step=False)

    need_key(q, str(l))
    jumps = l // big
    if jumps == 1:
        steps = [
            "The LCM is the smallest number that both %d and %d divide into exactly." % (a, b),
            "%d ÷ %d = %d exactly, so %d is already a multiple of %d. The LCM of %d and %d is %d." % (big, small, big // small, big, small, a, b, l),
        ]
    elif jumps <= 8:
        steps = [
            "The LCM is the smallest number that both %d and %d divide into exactly. Count up in jumps of the bigger number, %d: %s." % (
                a, b, big, listed([big * i for i in range(1, jumps + 1)])),
            "Check each one: can %d divide it exactly? %d is the first that works: %d × %d = %d, and it is also %d × %d." % (
                small, l, small, l // small, l, big, jumps),
            "So the LCM of %d and %d is %d." % (a, b, l),
        ]
    elif h == 1:
        steps = [
            "The LCM is the smallest number that both %d and %d divide into exactly." % (a, b),
            "%d and %d share no factor except 1. When that happens, the LCM is simply the two numbers multiplied." % (a, b),
            "%d × %d = %d. The LCM of %d and %d is %d." % (a, b, l, a, b, l),
        ]
    else:
        steps = [
            "The LCM is the smallest number that both %d and %d divide into exactly. A quick way: multiply the two numbers, then divide by their HCF." % (a, b),
            "The biggest number that divides both %d and %d is %d, so the HCF is %d." % (a, b, h, h),
            "%d × %d = %d, and %d ÷ %d = %d. The LCM of %d and %d is %d." % (a, b, a * b, a * b, h, l, a, b, l),
        ]
    keyed = "Yes! %d = %d × %d = %d × %d, and no smaller number is in both times tables." % (l, a, l // a, b, l // b)
    slips = [
        ("HCF instead of LCM", h,
         "This is the HCF, the highest number that divides both. The LCM is the lowest number that both %d and %d divide into, so it is at least %d." % (a, b, big)),
        ("multiplied the numbers", a * b if h > 1 else None,
         "%d × %d is in both times tables, but it is not the lowest one: %d and %d share the factor %d. Count up in %ds to find a smaller one." % (a, b, a, b, h, big)),
        ("added the numbers", a + b,
         "This adds %d + %d. The LCM is a number both divide into exactly: count up in %ds and stop at the first one %d divides." % (a, b, big, small)),
    ]

    def general(v):
        v = int(v)
        if v < big:
            return ["%d is smaller than %d. The LCM is a multiple of both numbers, so it cannot be smaller than the bigger one. Count up in %ds and stop at the first one %d divides." % (v, big, big, small),
                    "%d is smaller than one of the two numbers. The LCM is a multiple of both numbers, so it cannot be smaller than the bigger one." % v]
        if v % a == 0 and v % b == 0:
            return "%d is in both times tables, but it is not the lowest. Count up in %ds and stop at the first one %d divides." % (v, big, small)
        miss = a if v % a else b
        return "%d does not divide %d exactly, so it is not in the %d times table. Count up in %ds and stop at the first one %d divides." % (miss, v, miss, big, small)

    notes, kinds = build_notes(q, INT_OPT, l, keyed, slips, general)
    return Solution("LCM of two numbers", steps, notes, kinds, one_step=jumps == 1)


# ── Template: simple interest ────────────────────────────────────────────────

RS_OPT = r"Rs\.(\d+)"


def t_interest(q):
    text = q["questionText"].strip()
    m = M(r"Find the simple interest on Rs\.(\d+) at (\d+)% per annum for (\d+) years\.", text)
    want_amount = False
    if not m:
        m = M(r"Rs\.(\d+) is invested at (\d+)% simple interest\. What is the amount after (\d+) years\?", text)
        want_amount = True
    if not m:
        raise NoMatch("not a simple-interest question")
    p, r, t = (int(g) for g in m.groups())
    if (p * r) % 100 or t < 2:
        raise NoMatch("yearly interest is not a whole number of rupees")
    yearly = p * r // 100
    interest = yearly * t
    amount = p + interest
    ans = amount if want_amount else interest
    need_key(q, "Rs.%d" % ans)
    steps = [
        "Simple interest adds the same amount every year. %d%% means %d out of every 100, so one year's interest is %d × %d ÷ 100 = Rs.%d." % (r, r, p, r, yearly),
        "There are %d years, so the interest is %d × %d = Rs.%d%s" % (
            t, yearly, t, interest, "." if want_amount else ". The simple interest is Rs.%d." % interest),
    ]
    if want_amount:
        steps.append("The amount is the money put in plus the interest: %d + %d = Rs.%d. The amount is Rs.%d." % (p, interest, amount, amount))
        keyed = "Yes! %d years of Rs.%d interest is Rs.%d, and Rs.%d + Rs.%d = Rs.%d." % (t, yearly, interest, p, interest, amount)
    else:
        keyed = "Yes! One year earns Rs.%d, so %d years earn %d × %d = Rs.%d." % (yearly, t, yearly, t, interest)
    slips = []
    if want_amount:
        slips += [
            ("interest instead of amount", interest,
             "This is the interest only. The amount is the money you put in, Rs.%d, plus the interest." % p),
            ("interest for one year too many, and no money put in", yearly * (t + 1),
             "This is interest only, and for %d years, one more than the %d in the question. The amount is Rs.%d plus %d years of interest." % (t + 1, t, p, t)),
            ("one year's interest only", p + yearly,
             "This adds only one year's interest. Rs.%d earns interest every year for %d years." % (p, t)),
            ("forgot to divide by 100", p + p * r * t,
             "This forgets to divide by 100. %d%% means %d out of every 100, so one year's interest is %d × %d ÷ 100." % (r, r, p, r)),
        ]
    else:
        slips += [
            ("one year's interest only", yearly,
             "This is the interest for one year only. The money earns this much every year, for %d years." % t),
            ("amount instead of interest", amount,
             "This adds the Rs.%d you put in. The question asks only for the interest, the extra money earned." % p),
            ("interest for one year too many", yearly * (t + 1),
             "This is the interest for %d years, one more than the %d in the question." % (t + 1, t)),
            ("interest for one year too few", yearly * (t - 1) if t > 2 else None,
             "This is the interest for %d years, one fewer than the %d in the question." % (t - 1, t)),
            ("forgot to divide by 100", p * r * t,
             "This forgets to divide by 100. %d%% means %d out of every 100, so one year's interest is %d × %d ÷ 100." % (r, r, p, r)),
        ]

    def general(v):
        if want_amount:
            return "Rs.%d is %s Rs.%d plus %d years of interest. Find one year's interest (%d × %d ÷ 100 rupees), multiply it by %d, then add the Rs.%d." % (
                v, than(v, ans), p, t, p, r, t, p)
        return "Rs.%d is %s %d years of interest. Find one year's interest first (%d × %d ÷ 100 rupees), then multiply it by %d." % (
            v, than(v, ans), t, p, r, t)

    notes, kinds = build_notes(q, RS_OPT, ans, keyed, slips, general)
    return Solution("simple interest: %s" % ("amount" if want_amount else "interest"), steps, notes, kinds, one_step=False)


# ── Template: adding and taking away fractions ───────────────────────────────

FRAC_OPT = r"(\d+(?:/\d+)?)"


def t_fractions(q):
    m = M(r"What is (\d+)/(\d+) ([+−-]) (\d+)/(\d+)\?", q["questionText"].strip())
    if not m:
        raise NoMatch("not a sum of two fractions")
    a, d1, op, b, d2 = int(m.group(1)), int(m.group(2)), m.group(3), int(m.group(4)), int(m.group(5))
    plus = op == "+"
    sign = "+" if plus else "−"
    verb = "add" if plus else "subtract"
    if min(d1, d2) < 2 or a > d1 or b > d2:
        raise NoMatch("outside the simple case")
    x, y = Fraction(a, d1), Fraction(b, d2)
    result = x + y if plus else x - y
    if result < 0:
        raise NoMatch("negative result")
    key = keyed_text(q).strip()
    if value_of(key, FRAC_OPT) != result:
        raise KeyMismatch("computed %s, key %s is %r" % (frac_text(result), q["correctAnswer"], key))
    simple = frac_text(result)
    steps = []
    if d1 == d2:
        top = a + b if plus else a - b
        raw = "%d/%d" % (top, d1)
        if key not in (raw, simple):
            raise KeyMismatch("key %r is neither %s nor %s" % (key, raw, simple))
        steps.append("Both fractions have %d at the bottom, so every piece is the same size. You only need to %s the top numbers." % (d1, verb))
        if top == 0:
            steps.append("%d − %d = 0: you are taking away exactly what you started with, so nothing is left. The answer is 0." % (a, b))
        else:
            steps.append("%d %s %d = %d, and the bottom number stays %d. So the answer is %s." % (a, sign, b, top, d1, raw))
            if key != raw:
                g = math.gcd(top, d1)
                steps.append("Make it simpler: %d and %d both divide by %d. %s = %s. The answer is %s." % (top, d1, g, raw, simple, simple))
        same = d1
        ta, tb = a, b
    else:
        if key != simple:
            raise KeyMismatch("key %r is not in its simplest form %s" % (key, simple))
        big, small = max(d1, d2), min(d1, d2)
        if big % small:
            raise NoMatch("bottom numbers are not multiples of each other")
        k = big // small
        ta, tb = a, b
        if d1 == small:
            old, ta = "%d/%d" % (a, d1), a * k
            new_text = "%d/%d" % (ta, big)
        else:
            old, tb = "%d/%d" % (b, d2), b * k
            new_text = "%d/%d" % (tb, big)
        steps.append("The bottom numbers are different, so first make the pieces the same size. %d × %d = %d, so multiply the top and bottom of %s by %d: %s = %s." % (
            small, k, big, old, k, old, new_text))
        top = ta + tb if plus else ta - tb
        raw = "%d/%d" % (top, big)
        if top == 0:
            steps.append("Look at the two fractions: %d/%d − %d/%d. You are taking away exactly what you started with, so nothing is left: %d − %d = 0. The answer is 0." % (
                ta, big, tb, big, ta, tb))
        elif raw == simple:
            steps.append("Now the pieces are the same size, so work with the top numbers: %d %s %d = %d. The bottom stays %d. The answer is %s." % (ta, sign, tb, top, big, raw))
        else:
            g = math.gcd(top, big)
            steps.append("Now the pieces are the same size, so work with the top numbers: %d %s %d = %d. The bottom stays %d, giving %s." % (ta, sign, tb, top, big, raw))
            steps.append("Make it simpler: %d and %d both divide by %d. %s = %s. The answer is %s." % (top, big, g, raw, simple, simple))
        same = big
    if result == 0:
        keyed = "Yes! Taking away exactly what you started with leaves nothing: 0."
    elif d1 == d2:
        keyed = "Yes! The pieces are the same size, so %s the tops and keep the bottom: %s." % (verb, key)
    else:
        keyed = "Yes! With the same bottom number, %d/%d %s %d/%d = %s." % (ta, same, sign, tb, same, key)
    first, second = "%d/%d" % (a, d1), "%d/%d" % (b, d2)
    doing = "adding" if plus else "taking away"
    if d1 == d2:
        times = "This multiplies the top numbers. To %s fractions with the same bottom number, %s the tops and keep the bottom number." % (verb, verb)
    else:
        times = "This multiplies the top numbers. To %s fractions, give them the same bottom number first, then %s the tops." % (verb, verb)
    slips = [
        ("one of the fractions", x,
         "This is %s, the first fraction on its own. The %s still has to be done." % (first, doing)),
        ("one of the fractions", y,
         "This is %s, the second fraction on its own. The %s still has to be done." % (second, doing)),
        ("added tops and bottoms", Fraction(a + b, d1 + d2),
         "This adds the tops and the bottoms too. The bottom number tells the size of the pieces, and it stays the same: only the tops are added." if plus else
         "This adds the tops and the bottoms. The sign is −, and the bottom number tells the size of the pieces: keep it, and take away only the tops."),
        ("subtracted tops and bottoms", Fraction(a - b, d1 - d2) if (not plus and d1 != d2 and a >= b) else None,
         "This takes away the tops and the bottoms too. First give both fractions the same bottom number; then only the tops are taken away."),
        ("multiplied the tops", Fraction(a * b, d1), times),
        ("multiplied the tops", Fraction(a * b, d2), times),
        ("took away instead of adding", abs(x - y) if plus else None,
         "This takes away, but the sign is +, so add instead."),
        ("added instead of taking away", (x + y) if not plus else None,
         "This adds, but the sign is −, so take the second fraction away from the first instead."),
    ]

    def general(v):
        if d1 == d2:
            return "%s is %s what %s %s %s makes. Keep the bottom number %d and %s the top numbers." % (frac_text(v), than(v, result), first, sign, second, d1, verb)
        return "%s is %s what %s %s %s makes. Give both fractions the bottom number %d first, then %s the tops." % (frac_text(v), than(v, result), first, sign, second, same, verb)

    notes, kinds = build_notes(q, FRAC_OPT, result, keyed, slips, general)
    return Solution("fractions: %s bottom numbers" % ("same" if d1 == d2 else "different"), steps, notes, kinds, one_step=d1 == d2)


# ── The past-paper row IPM2020_G5_Q01 ────────────────────────────────────────

IPM_HINTS = [
    "Work it like a normal multiplication, from the ones place on the right. The ones digit of C × 7 must be 8, because the answer ends in 8.",
    "Only one digit times 7 ends in 8: try them. Write that 8 and carry the tens, then move left: B × 7 plus the carry must end in 9.",
    "Try a smaller one: in A3 × 4 = 29B, 3 × 4 = 12 gives B = 2, carry 1. Then A × 4 + 1 = 29, so A × 4 = 28 and A = 7: 73 × 4 = 292.",
]
IPM_STEPS = [
    "Start at the ones place. C × 7 must end in 8, and only 4 × 7 = 28 does that. So C = 4: write 8 and carry 2.",
    "Tens place: B × 7 + 2 must end in 9, so B × 7 ends in 7. Only 1 × 7 = 7 works, so B = 1, with nothing to carry.",
    "Hundreds place: 6 × 7 = 42. Write 2, so E = 2, and carry 4.",
    "Thousands place: A × 7 + 4 must end in 9, so A × 7 ends in 5. Only 5 × 7 = 35 works, so A = 5, and 35 + 4 = 39: write 9 and carry 3.",
    "Nothing is left to multiply, so the carried 3 is the first digit, D. Check: 5614 × 7 = 39298. So D = 3.",
]
IPM_NOTES = {
    "1": "That is B, the tens digit of A6BC (1 × 7 + 2 gives the 9). D is the first digit of the product D9E98.",
    "2": "That is E: 6 × 7 = 42 puts 2 in the hundreds place. D is the first digit of the product D9E98.",
    "4": "That is C, the ones digit of A6BC (4 × 7 = 28 ends in 8). D is the first digit of the product D9E98.",
}


def ipm_solutions():
    """Every digit assignment that makes A6BC × 7 = D9E98 true, with distinct letters."""
    found = []
    for A in range(1, 10):
        for B in range(10):
            for C in range(10):
                top = 1000 * A + 600 + 10 * B + C
                p = top * 7
                s = str(p)
                if len(s) != 5 or s[1] != "9" or s[3:] != "98":
                    continue
                D, E = int(s[0]), int(s[2])
                if len({A, B, C, D, E}) == 5:
                    found.append({"A": A, "B": B, "C": C, "D": D, "E": E, "top": top, "product": p})
    return found


def t_ipm(q):
    if q["questionText"].strip() != "In the multiplication A6BC × 7 = D9E98, each distinct letter represents a single distinct digit. Find D.":
        raise NoMatch("question text changed")
    sols = ipm_solutions()
    if len(sols) != 1:
        raise NoMatch("not exactly one solution (%d)" % len(sols))
    s = sols[0]
    if (s["A"], s["B"], s["C"], s["E"], s["top"], s["product"]) != (5, 1, 4, 2, 5614, 39298):
        raise NoMatch("the worked steps no longer fit the solution")
    need_key(q, str(s["D"]))
    notes, kinds = {}, {}
    for i, text in enumerate(options(q)):
        letter = LETTERS[i]
        if letter == q["correctAnswer"]:
            notes[letter], kinds[letter] = "Yes! 5614 × 7 = 39298, so D = 3.", "keyed"
        elif text in IPM_NOTES:
            notes[letter], kinds[letter] = IPM_NOTES[text], "another letter's digit"
        else:
            raise NoMatch("option %s has no note" % letter)
    return Solution("past paper: letter multiplication", IPM_STEPS, notes, kinds, one_step=False)


# ── Running it ───────────────────────────────────────────────────────────────

TEMPLATES = {
    "gr5_angles": t_angles, "gr5_equations": t_equation, "gr5_bodmas": t_bodmas, "gr5_area": t_area,
    "gr5_percentage": t_percentage, "gr5_hcflcm": t_hcf_lcm, "gr5_interest": t_interest, "gr5_fractions": t_fractions,
}


def is_target(q):
    return q.get("topicId") == "grade5" and (q.get("source") == "auto_generated_v2" or q["id"] == IPM_ID)


def notes_empty(q):
    return not any(str(v or "").strip() for v in (q.get("misconceptions") or {}).values())


def solve(q):
    if q["id"] == IPM_ID:
        return t_ipm(q)
    fn = TEMPLATES.get(q.get("node"))
    if fn is None:
        raise NoMatch("no template for node %s" % q.get("node"))
    return fn(q)


def check_solution(q, sol):
    """Problems that stop the row being written, and the letters whose note the gate hides until the answer shows."""
    problems = []
    fix = {"steps": [{"text": t, "latex": ""} for t in sol.steps], "why": "worked steps for a generated question"}
    if q["id"] == IPM_ID:
        fix["hints"] = IPM_HINTS
    problems += check_entry(q["id"], fix, q, "g5-var-steps")
    answer = keyed_text(q)
    late = []
    for letter in LETTERS:
        note = sol.notes.get(letter, "")
        keyed = letter == q["correctAnswer"]
        for p in note_problems(note, answer, keyed):
            problems.append("%s.notes.%s: %s (%s)" % (q["id"], letter, p, note))
        if not keyed and reveals(note, answer):
            late.append(letter)
    if len(set(sol.notes.values())) != 4:
        problems.append("%s.notes: two options share a note" % q["id"])
    return problems, late


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--show", help="print one question with its steps and notes")
    args = parser.parse_args()

    questions = bank.load_bank()
    targets = [q for q in questions if is_target(q)]
    with io.open(FIGURES, encoding="utf-8") as f:
        figures = json.load(f)

    changed_steps = changed_notes = changed_hints = 0
    skipped, mismatched, problems, differs_from_pane, hidden_until_shown = [], [], [], [], []
    per_template = collections.defaultdict(collections.Counter)
    slip_tally = collections.defaultdict(collections.Counter)

    for q in targets:
        try:
            sol = solve(q)
        except KeyMismatch as why:
            mismatched.append("%s: %s" % (q["id"], why))
            continue
        except NoMatch as why:
            skipped.append("%s: %s" % (q["id"], why))
            continue
        found, late = check_solution(q, sol)
        if late:
            hidden_until_shown.append("%s %s" % (q["id"], "".join(late)))
        if found:
            problems += found
            continue
        tally = per_template[sol.template]
        tally["rows"] += 1
        tally[q["difficulty"]] += 1
        if sol.one_step:
            tally["one step"] += 1
            tally["one step, %s" % q["difficulty"]] += 1
        for letter, kind in sol.kinds.items():
            if kind != "keyed":
                slip_tally[sol.template]["named" if kind != "general" else "general"] += 1
                if kind != "general":
                    slip_tally[sol.template][kind] += 1

        own = [s.get("text", "") for s in q.get("stepByStep") or []]
        pane = [s.get("text", "") for s in (figures.get(q["id"]) or {}).get("steps") or []]
        if pane and pane != sol.steps:
            differs_from_pane.append(q["id"])

        if args.show == q["id"]:
            print(json.dumps({"question": q["questionText"], "options": options(q), "key": q["correctAnswer"],
                              "steps": sol.steps, "notes": sol.notes, "kinds": sol.kinds}, ensure_ascii=False, indent=1))

        if not own:
            q["stepByStep"] = [{"step": i + 1, "text": t, "latex": ""} for i, t in enumerate(sol.steps)]
            changed_steps += 1
            tally["steps written"] += 1
        if notes_empty(q):
            q["misconceptions"] = {letter: sol.notes[letter] for letter in LETTERS}
            changed_notes += 1
            tally["notes written"] += 1
        if q["id"] == IPM_ID and not any((h or "").strip() for h in q.get("hints") or []):
            q["hints"] = list(IPM_HINTS)
            changed_hints += 1

    print("rows looked at: %d" % len(targets))
    print("\nper template          rows | Easy Med Hard | one step | steps written | notes written | notes: named slip / general")
    for name in sorted(per_template):
        t, s = per_template[name], slip_tally[name]
        print("  %-34s %3d | %3d %3d %3d | %3d | %3d | %3d | %3d / %3d" % (
            name, t["rows"], t["Easy"], t["Medium"], t["Hard"], t["one step"], t["steps written"], t["notes written"],
            s["named"], s["general"]))
    print("\nslips named")
    for name in sorted(slip_tally):
        kinds = {k: v for k, v in slip_tally[name].items() if k not in ("named", "general")}
        print("  %s: %s" % (name, ", ".join("%s %d" % kv for kv in sorted(kinds.items(), key=lambda kv: -kv[1]))))
    if mismatched:
        print("\nKEY MISMATCH, left alone (%d)" % len(mismatched))
        for line in mismatched:
            print("  " + line)
    if skipped:
        print("\ndid not read, left alone (%d)" % len(skipped))
        for line in skipped:
            print("  " + line)
    if hidden_until_shown:
        print("\nnotes that state the answer (the answer is in the question), shown only once it is revealed (%d rows): %s" % (
            len(hidden_until_shown), ", ".join(hidden_until_shown)))
    if differs_from_pane:
        print("\nsteps differ from the picture pane's computed steps, so their narration must be rebuilt (%d): %s" % (
            len(differs_from_pane), ", ".join(differs_from_pane)))
    if problems:
        print("\n%d PROBLEMS, nothing written" % len(problems))
        for p in problems[:80]:
            print("  " + p)
        sys.exit(1)

    print("\nwould write: steps on %d rows, notes on %d rows, hints on %d rows" % (changed_steps, changed_notes, changed_hints))
    if not args.write:
        print("dry run: nothing written (use --write)")
        return
    changed = bank.save_bank(questions)
    print("wrote %d bank files" % len(changed))


if __name__ == "__main__":
    main()
