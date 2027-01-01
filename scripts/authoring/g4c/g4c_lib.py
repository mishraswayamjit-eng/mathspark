"""Shared helpers for the Grade 4 authoring pass C (angles, triangles, quadrilaterals, circle,
counting, data handling). Every question is produced by a template function in one of the
g4c_<topic>.py files; this module turns a template's output into a bank row, an "Explain it
to me" lesson and a narration entry, and checks what can be checked here.

Safety (CLAUDE.md, Safety & Content Rules): a template computes its answer with exact
arithmetic (ints and fractions.Fraction) and gives a SECOND, independent derivation; `item()`
asserts that the two agree and that the four options are distinct. Nothing here is typed in by
hand.

Wrong options and their notes (scripts/authoring/g4_notes.py): the note on a wrong option must be
true for the number the child picked. A wrong option is built in one of three ways:
  slip(made, note, show)  a named slip: `made` is the slip's arithmetic ("180 − 65"), the option's
                          number is the value of `made`, and the note writes "made = value";
  from_text(text, note)   a number from the question itself, named in the note;
  check_it(text, note)    a nearby number no slip gives: the note starts "Check it" and puts
                          that number back into a true sum ("Check it: 80 + 110 = 190, not 180.").
build.py and test_g4c.py run g4_notes.note_problems() on every row and refuse any that fails.
"""
import hashlib
import os
import random
import re
import sys
from fractions import Fraction as F

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts", "bank"))
sys.path.insert(0, os.path.join(ROOT, "scripts", "speech"))
sys.path.insert(0, os.path.join(ROOT, "scripts", "authoring"))
import common  # noqa: E402  (scripts/speech/common.py: speak(), number_tokens())
import g4_notes  # noqa: E402  (scripts/authoring/g4_notes.py: the rule for wrong-option notes)

PI = F(22, 7)
LETTERS = "ABCD"


# ── Numbers ──────────────────────────────────────────────────────────────────

def fx(v):
    """A number as a child reads it: 65, 61.5, 3.25. Only terminating decimals are allowed."""
    v = F(v)
    if v.denominator == 1:
        return str(v.numerator)
    d = v.denominator
    while d % 2 == 0:
        d //= 2
    while d % 5 == 0:
        d //= 5
    assert d == 1, "not a terminating decimal: %s" % v
    s = "%.6f" % (v.numerator / v.denominator)
    return s.rstrip("0").rstrip(".")


def inr(v):
    """Indian digit grouping for whole numbers: 1,00,000; 17,880; 940."""
    v = F(v)
    assert v.denominator == 1
    n = str(abs(v.numerator))
    if len(n) > 3:
        head, tail = n[:-3], n[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        n = ",".join(parts + [tail])
    return ("-" if v < 0 else "") + n


def deg(v):
    return fx(v) + "°"


def is_whole(v):
    return F(v).denominator == 1


def terminating(v):
    try:
        fx(v)
        return True
    except AssertionError:
        return False


# ── Stable randomness ────────────────────────────────────────────────────────

def rng(*key):
    h = hashlib.sha256("|".join(str(k) for k in key).encode("utf-8")).hexdigest()
    return random.Random(int(h[:16], 16))


def pick(key, seq):
    """A stable choice from seq for this key."""
    return seq[int(hashlib.sha256(str(key).encode("utf-8")).hexdigest()[:8], 16) % len(seq)]


# ── Board ops for the lesson ─────────────────────────────────────────────────

def W(i, text, tone=None, label=False):
    d = {"op": "write", "id": i, "text": text}
    if tone:
        d["tone"] = tone
    if label:
        d["label"] = True
    return d


def G(i, text):
    """The question line (given pen, words)."""
    return W(i, text, tone="given", label=True)


def ANS(i, text):
    return W(i, text, tone="answer", label=True)


def FIG(i, spec):
    return {"op": "figure", "id": i, "spec": spec}


def MARK(line, text, shape="circle", nth=None):
    t = {"text": text}
    if nth:
        t["nth"] = nth
    return {"op": "mark", "line": line, "target": t, "shape": shape}


def NOTE(line, target, text, place="below"):
    return {"op": "note", "line": line, "target": {"text": target}, "text": text, "place": place}


def STRIKE(line, target, note=None):
    d = {"op": "strike", "line": line, "target": {"text": target}}
    if note:
        d["note"] = note
    return d


def GROUP(line, targets, label=None):
    d = {"op": "group", "line": line, "targets": [{"text": t} if isinstance(t, str) else t for t in targets]}
    if label:
        d["label"] = label
    return d


def ASK(choices, answer, if_not):
    return {"kind": "choose", "choices": list(choices), "answer": answer, "ifNot": if_not}


def B(say, *ops, ask=None):
    d = {"say": say}
    if ops:
        d["board"] = list(ops)
    if ask:
        d["ask"] = ask
    return d


def ask_order(key, right, others):
    """An ask's choices in a stable shuffled order: (choices, index of the right one)."""
    items = [right] + [o for o in others if o != right]
    r = rng("ask", key)
    order = list(range(len(items)))
    r.shuffle(order)
    choices = [items[i] for i in order]
    return choices, choices.index(right)


# ── Speech ───────────────────────────────────────────────────────────────────

def spoken(text):
    """Print to speech for this pass's own wording (built on common.speak)."""
    s = text or ""
    s = s.replace("π", "pi")
    s = re.sub(r"(\d)\s*:\s*(?=\d)", r"\1 is to ", s)
    s = re.sub(r"\bsq\.?\s*cm\b", "square centimetres", s)
    s = re.sub(r"\bsq\.?\s*m\b", "square metres", s)
    s = re.sub(r"(\d)\s*m\b(?!\w)", r"\1 metres", s)
    s = re.sub(r"(\d)\s*m\.", r"\1 metres.", s)
    s = s.replace("(", ", ").replace(")", ",")
    s = common.speak(s)
    s = s.replace("°", " degrees")
    s = re.sub(r"\bm\b", "metres", s)
    s = s.replace("?", "?").replace(" ,", ",")
    s = re.sub(r",\s*,", ",", s)
    s = re.sub(r",\s*([.?!])", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"^,\s*", "", s)
    s = s.rstrip(",").strip()
    return s


def latex_of(plain):
    """A plain maths line ("22/7 × 14 = 44") as the bank's KaTeX form."""
    s = plain.replace("−", "-").replace("×", "\\times").replace("÷", "\\div")
    s = re.sub(r"(\d+)/(\d+)", r"\\frac{\1}{\2}", s)
    s = s.replace("°", "^\\circ")
    return s


# ── One question ─────────────────────────────────────────────────────────────

class Bad(Exception):
    """The numbers drawn do not make a good question; draw again."""


def item(qtype, difficulty, text, answer, value, check, correct_note, slips, hints, steps, beats,
         board=None, lesson_check=None):
    """Assemble and check one question.

    answer        the keyed option text
    value, check  the answer's value by the template's main route, and by a second route
    slips         three (option text, note) pairs from slip(), from_text() or check_it()
    steps         list of (text, plain maths line or None)
    board         the Living Maths board this question is shaped for (None: no board expected)
    """
    if value != check:
        raise AssertionError("%s: the two derivations disagree (%s vs %s) in %r" % (qtype, value, check, text))
    opts = [answer] + [s[0] for s in slips]
    if len(slips) != 3 or len(set(opts)) != 4 or any(not o.strip() for o in opts):
        raise Bad("options not distinct: %r" % opts)
    if difficulty not in ("Easy", "Medium", "Hard"):
        raise AssertionError(difficulty)
    if len(hints) != 3 or any(not h for h in hints):
        raise AssertionError("three hints")
    for o, note in slips:
        if not note or note[0].islower():
            raise AssertionError("every distractor needs a note")
    return {
        "type": qtype, "difficulty": difficulty, "text": text, "answer": answer,
        "correct_note": correct_note, "slips": list(slips), "hints": list(hints),
        "steps": list(steps), "beats": beats, "board": board, "lesson_check": lesson_check,
    }


def generate(qtype, n, make, seed, tries=400):
    """n distinct questions from one template: make(r, i) returns an item or raises Bad."""
    out = []
    seen = set()
    r = rng(qtype, seed)
    i = 0
    attempts = 0
    while len(out) < n:
        attempts += 1
        if attempts > tries * n:
            raise AssertionError("%s: could not make %d questions" % (qtype, n))
        try:
            it = make(r, len(out))
        except Bad:
            continue
        if it["text"] in seen:
            continue
        seen.add(it["text"])
        out.append(it)
        i += 1
    return out


def to_row(qid, node, topic_id, sub_topic, it, key_index):
    """The bank row, with the keyed answer at option index key_index."""
    opts = [None] * 4
    notes = [None] * 4
    opts[key_index] = it["answer"]
    notes[key_index] = it["correct_note"]
    rest = [i for i in range(4) if i != key_index]
    for slot, (o, note) in zip(rest, it["slips"]):
        opts[slot] = o
        notes[slot] = note
    steps = []
    for i, (t, plain) in enumerate(it["steps"]):
        s = {"step": i + 1, "text": t}
        if plain:
            s["latex"] = latex_of(plain)
        steps.append(s)
    return {
        "id": qid, "node": node, "topicId": topic_id, "subTopic": sub_topic,
        "difficulty": it["difficulty"], "questionText": it["text"], "questionLatex": "",
        "options": [{"id": LETTERS[i], "text": opts[i]} for i in range(4)],
        "correctAnswer": LETTERS[key_index],
        "hints": list(it["hints"]),
        "stepByStep": steps,
        "misconceptions": {LETTERS[i]: notes[i] for i in range(4)},
        "source": "g4_authored",
    }


def speech_of(row, it):
    steps = []
    for (t, plain) in it["steps"]:
        s = spoken(t)
        if plain:
            s = (s.rstrip(".") + ". " + spoken(plain) + ".").strip()
        steps.append(s)
    return {
        "q": spoken(row["questionText"]),
        "options": [spoken(o["text"]) for o in row["options"]],
        "hints": [spoken(h) for h in row["hints"]],
        "steps": steps,
    }


def lesson_of(it):
    d = {"beats": it["beats"], "origin": "rule"}
    if it.get("lesson_check"):
        d["check"] = it["lesson_check"]
    return d


# ── Small maths helpers used by several topics ───────────────────────────────

def add_steps(a, b):
    """Lines that add a and b in two easy bites: [(line)], ending on "a + b = s"."""
    a, b = F(a), F(b)
    s = a + b
    out = []
    if is_whole(a) and is_whole(b) and b >= 10 and b % 10 != 0:
        tens = b - b % 10
        out.append("%s + %s = %s" % (fx(a), fx(tens), fx(a + tens)))
    out.append("%s + %s = %s" % (fx(a), fx(b), fx(s)))
    return out


def sub_steps(a, b):
    """Lines that take b from a in two bites, ending on "a − b = d"."""
    a, b = F(a), F(b)
    d = a - b
    out = []
    if is_whole(a) and is_whole(b) and b >= 10 and b % 10 != 0:
        tens = b - b % 10
        out.append("%s − %s = %s" % (fx(a), fx(tens), fx(a - tens)))
    out.append("%s − %s = %s" % (fx(a), fx(b), fx(d)))
    return out


# ── Wrong options and their notes (see the module docstring) ─────────────────

def value_of(made):
    """The exact value of a slip's arithmetic, read by the same parser the notes checker uses."""
    v = g4_notes.side_value(made)
    assert v is not None, "not a calculation: %r" % made
    return v


def slip(made, note, show=fx):
    """A wrong option from a named slip, as (option text, note): the option's number is the value
    of `made`, and "{sum}" in the note becomes "made = value" (g4_notes.slip)."""
    return g4_notes.slip(made, note, show)


def slip_v(made, note):
    """As slip(), as (value, note) for candidate lists that choose their options later."""
    v, filled = g4_notes.slip(made, note, lambda x: x)
    return (int(v) if v.denominator == 1 else v), filled


def from_text(text, note):
    """A wrong option that is a number from the question itself; the note names that number."""
    return text, note


def check_it(text, note):
    """A nearby number that no slip gives: the note puts it back into a true sum."""
    assert note.startswith("Check it"), note
    return text, note


def check_sum(show, v, parts, total, tail=""):
    """A nearby number v for 'the total minus what we know': the note adds v to the known parts
    ("Check it: 110 + 80 = 190, not 180.")."""
    s = sum(F(p) for p in parts) + F(v)
    terms = " + ".join(fx(p) for p in list(parts) + [v])
    return check_it(show(v), "Check it: %s = %s, not %s.%s" % (terms, fx(s), fx(total), (" " + tail) if tail else ""))
