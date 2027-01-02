"""Shared parts of the Grade 5 exam-level authoring generators (scripts/authoring/g5_exam_*.py).

Every question is built by a Python function that
  * computes its answer with exact arithmetic (integers and fractions.Fraction),
  * builds each wrong choice from a named, realistic slip (its note says which slip),
  * re-derives the answer a second, independent way and asserts that both agree,
  * writes three hints, worked steps, a kind note for every choice, an "Explain it to me"
    lesson (data/teach) and spoken narration (data/question-speech).

`assemble()` then checks each question with the repo's own content checkers, exactly as
they run on the bank: scripts/fixes/check.py (hints and steps: no answer given away, every
written sum true), scripts/teach/validate.py (the lesson's board maths is true and it ends
on the keyed answer), scripts/speech/validate.py (narration says the same numbers) and the
kind-note rules of src/lib/kindNote.ts. Anything that fails stops the build.

Nothing here calls a model or the network. Run by scripts/authoring/build_g5_exam.py.
"""
import importlib.util
import os
import re
import sys
from fractions import Fraction as F

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))


def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, rel))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


sys.path.insert(0, os.path.join(ROOT, "scripts", "bank"))
sys.path.insert(0, os.path.join(ROOT, "scripts", "speech"))
import bank  # noqa: E402
import common as speech_common  # noqa: E402  (scripts/speech/common.py)

FIXES = _load("g5exam_fixes_check", "scripts/fixes/check.py")
TEACH = _load("g5exam_teach_validate", "scripts/teach/validate.py")
SPEECH = _load("g5exam_speech_validate", "scripts/speech/validate.py")


class AuthoringError(Exception):
    pass


class Retry(Exception):
    """The drawn numbers do not make a clean exam question: draw again."""


def retry_unless(cond):
    if not cond:
        raise Retry()


def need(cond, msg):
    """An assertion that survives `python -O`: the build stops with the message."""
    if not cond:
        raise AuthoringError(msg)


# ── Numbers ──────────────────────────────────────────────────────────────────

def n(x):
    """A number as the bank writes it: 12, 12.5, 0.75. Only whole numbers or terminating decimals."""
    x = F(x)
    if x.denominator == 1:
        return str(x.numerator)
    for k in range(1, 7):
        scaled = x * 10 ** k
        if scaled.denominator == 1:
            v = abs(scaled.numerator)
            digits = str(v).rjust(k + 1, "0")
            out = ("-" if x < 0 else "") + digits[:-k] + "." + digits[-k:]
            out = out.rstrip("0").rstrip(".")
            need(F(out) == x, "decimal form of %s" % x)
            return out
    raise AuthoringError("%s does not end as a short decimal" % x)


def whole(x):
    x = F(x)
    return x.denominator == 1


def rs(x):
    return "₹" + n(x)


def hm(minutes):
    """A duration in minutes as words: '2 hours 30 minutes', '45 minutes', '1 hour'."""
    minutes = F(minutes)
    need(whole(minutes) and minutes > 0, "hm needs whole minutes: %s" % minutes)
    m = int(minutes)
    h, r = divmod(m, 60)
    parts = []
    if h:
        parts.append("%d hour%s" % (h, "" if h == 1 else "s"))
    if r:
        parts.append("%d minute%s" % (r, "" if r == 1 else "s"))
    return " ".join(parts)


def ms(seconds):
    """A duration in seconds as words: '7 minutes 20 seconds', '45 seconds'."""
    seconds = F(seconds)
    need(whole(seconds) and seconds > 0, "ms needs whole seconds: %s" % seconds)
    s = int(seconds)
    m, r = divmod(s, 60)
    parts = []
    if m:
        parts.append("%d minute%s" % (m, "" if m == 1 else "s"))
    if r:
        parts.append("%d second%s" % (r, "" if r == 1 else "s"))
    return " ".join(parts)


def clock(minutes_after_midnight):
    """'7:05 am', '12:30 pm', '9:15 pm' for a time of day given in minutes after midnight."""
    t = int(minutes_after_midnight) % (24 * 60)
    h, m = divmod(t, 60)
    suffix = "am" if h < 12 else "pm"
    h12 = h % 12 or 12
    return "%d:%02d %s" % (h12, m, suffix)


def ym(months):
    """A time in months as years and months: '12 years 6 months', '8 years'."""
    need(whole(months) and months > 0, "ym needs whole months")
    y, r = divmod(int(months), 12)
    parts = []
    if y:
        parts.append("%d year%s" % (y, "" if y == 1 else "s"))
    if r:
        parts.append("%d month%s" % (r, "" if r == 1 else "s"))
    return " ".join(parts)


# ── Story parts ──────────────────────────────────────────────────────────────

BOYS = ["Aarav", "Kabir", "Rohan", "Vivaan", "Arjun", "Nikhil", "Farhan", "Tejas", "Rahul", "Siddharth",
        "Harsh", "Manoj", "Imran", "Dev", "Yash", "Aditya", "Karan", "Sameer", "Gaurav", "Pranav"]
GIRLS = ["Meera", "Ananya", "Ishita", "Diya", "Kavya", "Sana", "Priya", "Aditi", "Zoya", "Neha",
         "Lakshmi", "Pooja", "Anjali", "Shreya", "Riya", "Tanvi", "Nandini", "Fatima", "Gauri", "Simran"]


def person(rng):
    """A name with its pronouns: (name, he/she, his/her, him/her)."""
    if rng.random() < 0.5:
        return rng.choice(BOYS), "he", "his", "him"
    return rng.choice(GIRLS), "she", "her", "her"


def cap(s):
    return s[:1].upper() + s[1:]


# ── Lessons ("Explain it to me") ─────────────────────────────────────────────

def W(id_, text, tone=None, label=False):
    op = {"op": "write", "id": id_, "text": text}
    if label:
        op["label"] = True
    if tone:
        op["tone"] = tone
    return op


def MARK(line, target, shape="circle"):
    return {"op": "mark", "line": line, "target": {"text": target}, "shape": shape}


def NOTE(line, target, text, place="below"):
    return {"op": "note", "line": line, "target": {"text": target}, "text": text, "place": place}


def FIG(id_, spec):
    return {"op": "figure", "id": id_, "spec": spec}


def B(say, *ops, ask=None):
    beat = {"say": say}
    if ops:
        beat["board"] = list(ops)
    if ask is not None:
        beat["ask"] = ask
    return beat


def ASK(choices, right, if_not, rot=0):
    """A 'choose' ask. `right` is the index of the right choice in `choices` as given;
    `rot` turns the list so the right choice does not always sit in the same place."""
    if len(set(choices)) != len(choices):
        raise Retry()  # these numbers make two of the lesson's choices the same
    k = rot % len(choices)
    turned = choices[k:] + choices[:k]
    return {"kind": "choose", "choices": turned, "answer": (right - k) % len(choices), "ifNot": if_not}


def lesson(beats):
    return {"origin": "authored", "beats": beats}


# ── Narration ────────────────────────────────────────────────────────────────

_SPOKEN = [
    (r"\s?°C\b", " degrees Celsius"),
    (r"∠\s*", "angle "),
    (r"(\d):(\d\d)\s*am\b", r"\1 \2 a m"),
    (r"(\d):(\d\d)\s*pm\b", r"\1 \2 p m"),
    (r"\bsq m\b", "square metres"),
    (r"\bsq cm\b", "square centimetres"),
    (r"(\d) m\b(?!/)", r"\1 metres"),
    (r"\bm/s\b", "metres per second"),
    (r"\bkm/hr\b", "kilometres per hour"),
    (r"(\d)\s*%", r"\1 per cent"),
]


def spoken(text):
    """Speech for a printed string: the same numbers in the same order, in words and digits only."""
    s = text
    for pat, rep in _SPOKEN:
        s = re.sub(pat, rep, s)
    s = speech_common.speak(s)
    s = s.replace("(", "").replace(")", "").replace(" ,", ",")
    s = re.sub(r"\s+", " ", s).strip()
    return s


# ── Kind notes (mirrors src/lib/kindNote.ts) ─────────────────────────────────

_FORBIDDEN = re.compile(r"\b(?:wrong\w*|incorrect\w*|error\w*|erroneous\w*|fail\w*)\b", re.I)
_THIRD = re.compile(r"\b(?:students?|learners?|pupils?)\b|\b(?:the|a|this|that)\s+child\b", re.I)
_DRAFT = re.compile(r"\bwait\b|\blet me\b|\brecalculat\w*|\bactually\b|\bmore likely\b|\bhmm+\b|\btodo\b|\?\?|\bcheck this\b", re.I)
_GIVES = re.compile(r"\b(?:correct\w*|right answer|the answer|answer is|answer was|answer should|answer would)\b", re.I)
_NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def note_problems(note, answer_text, is_key):
    out = []
    t = note.strip()
    if not t:
        return ["empty note"]
    if len(t) > 300:
        out.append("note longer than 300")
    if _FORBIDDEN.search(t):
        out.append("forbidden word")
    if _THIRD.search(t):
        out.append("third person")
    if _DRAFT.search(t):
        out.append("drafting words")
    if not is_key:
        if _GIVES.search(t):
            out.append("answer words")
        ans = {x.replace(",", "") for x in _NUM.findall(answer_text)}
        got = {x.replace(",", "") for x in _NUM.findall(t)}
        if ans & got:
            out.append("states the answer %s" % sorted(ans & got))
    return out


# ── One question ─────────────────────────────────────────────────────────────

SUBTOPIC = {
    "gr5_speed": "Grade 5 — Time, Distance & Speed",
    "gr5_profitloss": "Grade 5 — Profit & Loss",
    "gr5_interest": "Grade 5 — Simple interest",
    "gr5_area": "Grade 5 — Area and perimeter",
    # Round two (G5C). Each label contains its node's subTopicKey (src/data/topicTree.ts), which the
    # mock-test slots match on: angle, triangle, decimal, integer, money, addition.
    "gr5_angles": "Grade 5 — Angles",
    "gr5_triangles": "Grade 5 — Triangles",
    "gr5_decimals": "Grade 5 — Decimals",
    "gr5_integers": "Grade 5 — Integers",
    "gr5_percentage": "Grade 5 — Percentage & Money",
    "gr5_operations1": "Grade 5 — Addition & Subtraction",
    # The Easy round (G5D). Each label contains its node's subTopicKey: counting, sequence, square.
    "gr5_counting": "Grade 5 — Counting and number formation",
    "gr5_sequences": "Grade 5 — Sequences & Series",
    "gr5_squares": "Grade 5 — Squares and square roots",
}
PREFIX = {"gr5_speed": "SPEED", "gr5_profitloss": "PROFITLOSS", "gr5_interest": "INTEREST", "gr5_area": "AREA",
          "gr5_angles": "ANGLES", "gr5_triangles": "TRIANGLES", "gr5_decimals": "DECIMALS",
          "gr5_integers": "INTEGERS", "gr5_percentage": "PERCENTAGE", "gr5_operations1": "OPERATIONS1",
          "gr5_counting": "COUNTING", "gr5_sequences": "SEQUENCES", "gr5_squares": "SQUARES"}
ID_PREFIX = "G5B_"
SOURCE = "g5_authored"


# ── Strict checks for every choice's note (round two, G5C) ───────────────────
#
# Round one and a Grade 4 round both shipped notes whose story did not match the number shown.
# In strict mode every wrong choice is a slip: (text, note, calc), where `calc` is the slip's
# arithmetic written with the numbers of the question (for example "2 × 7 × (30 + 20)"). The
# build then recomputes `calc` on its own, from the string, and the option must show exactly
# that number. Every number in `calc` must come from the question or its worked steps (or be
# a small constant), every sum written in any note must be true, and every number a note
# mentions must come from the question, the steps, the option itself or its slip.
# A wrong choice with no number (a word choice) has calc None. There is no fallback to a
# "nearby number": if a slip gives no usable choice, the type function draws new numbers.

CONSTANTS = {F(x) for x in list(range(0, 13)) + [15, 20, 24, 30, 45, 60, 90, 100, 180, 270, 360, 1000]}
_NUMTOK = re.compile(r"(?<![\d.])[−-]?\d+(?:\.\d+)?(?:/\d+)?")
_GROUP = re.compile(r"(?<![\d,])(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?!\d)(?!,\d)")


def _plain(text):
    s = _GROUP.sub(lambda m: m.group(0).replace(",", ""), text)
    for k, v in {"½": "1/2", "¼": "1/4", "¾": "3/4"}.items():
        s = s.replace(k, v)
    return s


def numbers_of(text, signed=True):
    """The numbers written in a text, as Fractions, in order ('−12' is −12 when signed; '3/4' is 3/4)."""
    out = []
    for m in _NUMTOK.finditer(_plain(text)):
        t = m.group(0)
        neg = t[0] in "−-"
        body = t[1:] if neg else t
        # A minus sign is a sign only when it does not follow a number (so "20 − 4" is 20 and 4).
        if neg:
            before = _plain(text)[:m.start()].rstrip()
            if not signed or (before and (before[-1].isdigit() or before[-1] in ")°%")):
                neg = False
        v = F(body) if "/" not in body else F(int(body.split("/")[0]), int(body.split("/")[1]))
        out.append(-v if neg else v)
    return out


def calc_value(expr):
    """The exact value of a slip's arithmetic, read from the string alone (FIXES' parser, with signs)."""
    s = _plain(expr).replace("°", "").replace("%", "").replace("₹", "")
    v = FIXES._value(s)
    need(v is not None, "slip arithmetic %r is not plain arithmetic" % expr)
    return v


_SUMRUN = re.compile(r"[−\-(]?[0-9(][0-9 .()+\-−–×÷/]*(?:=\s*[−\-]?[0-9 .()+\-−–×÷/]*)+[0-9)]")


def false_sums(text):
    """Written sums in a text that do not hold, negatives included (degrees, rupees and per cents ignored)."""
    clean = _plain(text).replace("°", "").replace("₹", "")
    out = []
    for m in _SUMRUN.finditer(clean):
        run = m.group(0)
        before = clean[:m.start()].rstrip()[-1:]
        after = clean[m.end():].lstrip()[:1]
        if before and (before in "×x*÷/+%^√(=" or (before.isalpha() and clean[m.start() - 1:m.start()] != " ")):
            continue
        if after and after in "×*÷/+−–%^":
            continue
        sides = run.split("=")
        vals = [FIXES._value(x) for x in sides]
        for i in range(len(sides) - 1):
            a, b = vals[i], vals[i + 1]
            if a is None or b is None:
                continue
            if not (re.search(r"[+×÷/]|\d\s*[−\-–]\s*[\d(]", sides[i]) or re.search(r"[+×÷/]|\d\s*[−\-–]\s*[\d(]", sides[i + 1])):
                continue
            if a != b:
                out.append("%s = %s" % (sides[i].strip(), sides[i + 1].strip()))
    return out


def strict_problems(it, texts, notes, calcs, slot, steps):
    """Everything untrue or ungrounded about a question's notes (see the comment above)."""
    out = []
    grounded = set(numbers_of(it["q"], signed=False)) | {abs(x) for x in numbers_of(it["q"])}
    for s in steps:
        grounded |= {abs(x) for x in numbers_of(s)}
    grounded |= CONSTANTS
    for i, (text, note, calc) in enumerate(zip(texts, notes, calcs)):
        letter = "ABCD"[i]
        for bad in false_sums(note) + false_sums(text):
            out.append("%s: a sum that is not true: %s" % (letter, bad))
        shown = numbers_of(text)
        mine = {abs(x) for x in shown}
        if i != slot and shown:
            if not calc:
                out.append("%s: a numeric wrong choice needs its slip's arithmetic (calc)" % letter)
            else:
                calcs_i = calc if isinstance(calc, (list, tuple)) else [calc]
                if len(calcs_i) != len(shown):
                    out.append("%s: %d numbers shown but %d slip sums" % (letter, len(shown), len(calcs_i)))
                for c, v in zip(calcs_i, shown):
                    got = calc_value(c)
                    if got != v:
                        out.append("%s: slip %r gives %s but the choice shows %s" % (letter, c, got, v))
                    for x in numbers_of(c, signed=False):
                        if abs(x) not in grounded:
                            out.append("%s: slip %r uses %s, which is not in the question or the steps" % (letter, c, x))
                        mine.add(abs(x))
        elif i != slot and calc:
            out.append("%s: a word choice has no slip sum" % letter)
        for x in numbers_of(note):
            if abs(x) not in grounded and abs(x) not in mine:
                out.append("%s: the note says %s, which is not in the question, the steps, this choice or its slip" % (letter, x))
    return out


def item(*, q, ans, ans_note, wrong, hints, steps, lesson_beats, key):
    """What a type function returns. `wrong` is a list of (text, note) slips in order of
    preference; the first three that differ from the answer and from each other are used."""
    return {"q": q, "ans": ans, "ans_note": ans_note, "wrong": wrong, "hints": hints,
            "steps": steps, "lesson": lesson(lesson_beats), "key": key}


def assemble(node, number, type_id, tpl, difficulty, it, slot, id_prefix=ID_PREFIX, strict=False):
    """Turn a type function's item into a bank row, a lesson and narration, and check all three.
    With `strict` (round two), every wrong choice is a (text, note, calc) slip and the notes pass
    strict_problems()."""
    qid = "%s%s_%03d" % (id_prefix, PREFIX[node], number)
    where = "%s (%s/%s)" % (qid, type_id, tpl)
    wrong = []
    seen = {it["ans"].strip().lower()}
    for entry in it["wrong"]:
        if strict:
            need(len(entry) == 3, "%s: a strict wrong choice is (text, note, calc)" % where)
        text, note = entry[0], entry[1]
        calc = entry[2] if len(entry) == 3 else None
        k = text.strip().lower()
        if k in seen:
            continue
        seen.add(k)
        wrong.append((text, note, calc))
        if len(wrong) == 3:
            break
    if len(wrong) < 3:
        raise Retry()
    # Noon and midnight read badly as "12:00 pm" / "12:00 am": draw other numbers instead.
    if any("12:00" in t for t in [it["q"], it["ans"]] + [w[0] for w in wrong]):
        raise Retry()
    # The keyed answer goes in the slot the caller chose (spread evenly over A-D).
    texts = [w[0] for w in wrong]
    notes = [w[1] for w in wrong]
    calcs = [w[2] for w in wrong]
    texts.insert(slot, it["ans"])
    notes.insert(slot, it["ans_note"])
    calcs.insert(slot, None)
    letters = "ABCD"
    key = letters[slot]
    need(len(set(t.strip().lower() for t in texts)) == 4, "%s: choices not distinct" % where)
    need(texts[slot] == it["ans"], "%s: answer not in its slot" % where)
    for i, note in enumerate(notes):
        probs = note_problems(note, it["ans"], i == slot)
        need(not probs, "%s: note %s: %s (%s)" % (where, letters[i], probs, note))
    if strict:
        probs = strict_problems(it, texts, notes, calcs, slot, it["steps"])
        need(not probs, "%s: notes: %s" % (where, probs))
        for h in it["hints"]:
            need(not false_sums(h), "%s: hint sum not true: %s" % (where, false_sums(h)))
        for s in it["steps"]:
            need(not false_sums(s), "%s: step sum not true: %s" % (where, false_sums(s)))
    steps = [{"step": i + 1, "text": s} for i, s in enumerate(it["steps"])]
    row = {
        "id": qid, "node": node, "topicId": "grade5", "subTopic": SUBTOPIC[node], "difficulty": difficulty,
        "questionText": it["q"], "questionLatex": "",
        "options": [{"id": letters[i], "text": texts[i]} for i in range(4)],
        "correctAnswer": key, "hints": list(it["hints"]), "stepByStep": steps,
        "misconceptions": {letters[i]: notes[i] for i in range(4)}, "source": SOURCE,
    }
    # Hints and steps: the repo's fix checker (true sums, no answer in a hint, last step states it).
    fix = {"hints": row["hints"], "steps": [{"text": s["text"], "latex": ""} for s in steps], "why": "new exam-level question"}
    probs = FIXES.check_entry(qid, fix, row, "g5-exam")
    if probs and all(".hints[" in p and "]: states the answer" in p for p in probs):
        raise Retry()  # a hint (often the fixed worked example) happens to share a number with this answer: draw again
    need(not probs, "%s: hints/steps: %s" % (where, probs))
    need(3 <= len(steps) <= 5, "%s: 3 to 5 steps" % where)
    # The lesson: the teach validator.
    probs = TEACH.check_script(qid, it["lesson"], row)
    need(not probs, "%s: lesson: %s" % (where, probs))
    # Narration.
    speech = {"q": spoken(row["questionText"]), "options": [spoken(t) for t in texts],
              "hints": [spoken(h) for h in row["hints"]], "steps": [spoken(s["text"]) for s in steps]}
    probs = SPEECH.check_entry(qid, speech, row)
    need(not probs, "%s: narration: %s" % (where, probs))
    if strict:
        row["_calcs"] = calcs  # kept for the build's own audit and --show; never written to the bank
    return row, it["lesson"], speech
