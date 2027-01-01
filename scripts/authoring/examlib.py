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
}
PREFIX = {"gr5_speed": "SPEED", "gr5_profitloss": "PROFITLOSS", "gr5_interest": "INTEREST", "gr5_area": "AREA"}
ID_PREFIX = "G5B_"
SOURCE = "g5_authored"


def item(*, q, ans, ans_note, wrong, hints, steps, lesson_beats, key):
    """What a type function returns. `wrong` is a list of (text, note) slips in order of
    preference; the first three that differ from the answer and from each other are used."""
    return {"q": q, "ans": ans, "ans_note": ans_note, "wrong": wrong, "hints": hints,
            "steps": steps, "lesson": lesson(lesson_beats), "key": key}


def assemble(node, number, type_id, tpl, difficulty, it, slot):
    """Turn a type function's item into a bank row, a lesson and narration, and check all three."""
    qid = "%s%s_%03d" % (ID_PREFIX, PREFIX[node], number)
    where = "%s (%s/%s)" % (qid, type_id, tpl)
    wrong = []
    seen = {it["ans"].strip().lower()}
    for text, note in it["wrong"]:
        k = text.strip().lower()
        if k in seen:
            continue
        seen.add(k)
        wrong.append((text, note))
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
    texts.insert(slot, it["ans"])
    notes.insert(slot, it["ans_note"])
    letters = "ABCD"
    key = letters[slot]
    need(len(set(t.strip().lower() for t in texts)) == 4, "%s: choices not distinct" % where)
    need(texts[slot] == it["ans"], "%s: answer not in its slot" % where)
    for i, note in enumerate(notes):
        probs = note_problems(note, it["ans"], i == slot)
        need(not probs, "%s: note %s: %s (%s)" % (where, letters[i], probs, note))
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
    return row, it["lesson"], speech
