"""Mistake notes for the Grade 5 past-paper questions (sources g5_final_2016 ... g5_final_2025).

    python -X utf8 scripts/fixes/g5_paper_notes.py                 # check every record, show what would change
    python -X utf8 scripts/fixes/g5_paper_notes.py --write         # ... then write the bank
    python -X utf8 scripts/fixes/g5_paper_notes.py --year 2016     # check one year's file only
    python -X utf8 scripts/fixes/g5_paper_notes.py --show <id>     # one question with its notes

These rows came with a worked solution but no note for any option. The notes are written by
hand, offline, one question at a time, from the question, its options, its key and its verified
steps, and kept in scripts/fixes/g5_paper_notes/<year>.json:

    { "<question id>": {
        "key": "C",                                   # the key the notes were written for
        "options": {"A": "...", "B": "...", ...},      # the option texts they were written for
        "notes": {"A": "...", "B": "...", "C": "Yes! ...", "D": "..."},
        "calc": {"A": ["12 + 8 = 20"]},                # every sum a note writes out (verbatim in it)
        "slip": ["A"]                                  # notes that name the slip giving that option
    } }

Rows deliberately left without notes are listed, with the reason, in _skipped.json.

What is checked, for every note (exit code 1 if anything fails; nothing is written then):
  - the record's key and option texts are still the bank's (else the notes may no longer fit);
  - the keyed option's note starts "Yes!"; no other note does;
  - tone: no word the tone rule bans, nothing written about "the student", no drafting,
    not a bare placeholder, at most 38 words and 300 characters, British spelling;
  - every "=" in a note sits inside one of its declared sums, and every declared sum is exactly
    true (exact fractions; "a ÷ b = q remainder r"; "4/5 of 60", "12% of 200"; a sum with letters
    is checked as algebra by substituting values), or is quoted word for word from the question,
    hints or steps (which are already verified; "x = −24", "T + E = 4");
  - a note listed in "slip" has a sum whose last side equals the option's own value, so "this
    gives <option>" is machine-checked;
  - every number in a note outside its sums comes from the question, options, hints or steps
    (or is a small counting number), and so does the first side of every sum;
  - a note for a wrong option passes a mirror of the app's note gate (src/lib/kindNote.ts) while
    the question is still open: in particular it never states a number of the keyed answer.

Only rows whose four notes are all empty (or already equal the record) are written, and only
their `misconceptions` change. Running it again changes nothing.
"""
import argparse
import glob
import io
import json
import os
import random
import re
import sys
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from check import ROOT, bank, false_arithmetic, ungroup  # noqa: E402

RECORDS = os.path.join(HERE, "g5_paper_notes")
SKIPPED = os.path.join(RECORDS, "_skipped.json")
LETTERS = "ABCD"
MAX_WORDS = 38
MAX_CHARS = 300

# ── The note gate (a mirror of src/lib/kindNote.ts) ──────────────────────────

FORBIDDEN = re.compile(r"\b(?:wrong\w*|incorrect\w*|error\w*|erroneous\w*|fail\w*)\b", re.I)
THIRD_PERSON = re.compile(r"\b(?:students?|learners?|pupils?)\b|\b(?:the|a|this|that)\s+child\b", re.I)
DRAFTING = re.compile(r"\bwait\b|\blet me\b|\brecalculat\w*|\bactually\b|\bmore likely\b|\bhmm+\b|\btodo\b|\?\?|\bcheck this\b", re.I)
PLACEHOLDER = re.compile(
    r"^(?:not quite|not quite\s*[—–-]\s*(?:try again|keep going)|try again|keep trying|good try|correct|right|well done"
    r"|well done!?\s*correct|nice try|almost)[.!\s]*$", re.I)
GIVES_AWAY = re.compile(r"\b(?:correct\w*|right answer|the answer|answer is|answer was|answer should|answer would)\b", re.I)
GATE_NUMBER = re.compile(r"\d+(?:[.,/]\d+)*")


def gate_numbers(text):
    return [t.replace(",", "") for t in GATE_NUMBER.findall(text)]


def reveals_answer(note, answer_text):
    if GIVES_AWAY.search(note):
        return True
    answer = answer_text.strip()
    if not answer:
        return True
    nums = gate_numbers(answer)
    if nums:
        return bool(set(nums) & set(gate_numbers(note)))
    words = re.sub(r"\s+", " ", answer.lower())
    return bool(re.search(r"(?:^|[^a-z0-9])%s(?:$|[^a-z0-9])" % re.escape(words), note.lower()))


def gate_rule(note, revealed, answer_text=""):
    """The first rule of kindNoteRule that `note` breaks, or None."""
    note = note.strip()
    if not note:
        return "empty"
    if PLACEHOLDER.match(note):
        return "placeholder"
    if len(note) > 300:
        return "tooLong"
    if FORBIDDEN.search(note):
        return "forbiddenWord"
    if THIRD_PERSON.search(note):
        return "thirdPerson"
    if DRAFTING.search(note):
        return "drafting"
    if not revealed and reveals_answer(note, answer_text):
        return "givesAnswer"
    return None


# ── Exact arithmetic, with letters ───────────────────────────────────────────

VARS = "abcdefghijklmnopqrstuvwxyz"
_TOK = re.compile(r"\d+(?:\.\d+)?|[a-z]|[()+\-*/^]")
UNICODE_FRACTIONS = {"½": "(1/2)", "¼": "(1/4)", "¾": "(3/4)", "⅓": "(1/3)", "⅔": "(2/3)"}


def normalise(expr):
    s = ungroup(expr)
    for k, v in UNICODE_FRACTIONS.items():
        s = s.replace(k, v)
    s = re.sub(r"(\d+(?:\.\d+)?)\s*%\s+of\b", r"(\1/100)*", s)
    s = re.sub(r"\s+of\s+", "*", s)
    s = s.replace("%", "").replace("°", "")
    s = (s.replace("×", "*").replace("÷", "/").replace("−", "-").replace("–", "-")
         .replace("²", "^2").replace("³", "^3").replace(":", "/"))
    return s.strip()


class Poly:
    """Evaluate an expression with letters, for one assignment of values to the letters."""

    def __init__(self, expr, values):
        self.tokens = _TOK.findall(expr)
        if "".join(self.tokens) != expr.replace(" ", ""):
            raise ValueError("cannot read %r" % expr)
        self.pos = 0
        self.values = values

    def peek(self):
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def take(self):
        self.pos += 1
        return self.tokens[self.pos - 1]

    def run(self):
        v = self.total()
        if self.pos != len(self.tokens):
            raise ValueError("left over")
        return v

    def total(self):
        v = self.product()
        while self.peek() in ("+", "-"):
            op = self.take()
            w = self.product()
            v = v + w if op == "+" else v - w
        return v

    def product(self):
        v = self.power()
        while True:
            t = self.peek()
            if t in ("*", "/"):
                self.take()
                w = self.power()
                if t == "/":
                    if w == 0:
                        raise ValueError("divide by 0")
                    v = v / w
                else:
                    v = v * w
            elif t is not None and (t == "(" or t in VARS or re.match(r"\d", t)):
                # Implicit multiplication: 2b, 3(a + b), ab.
                v = v * self.power()
            else:
                return v

    def power(self):
        v = self.atom()
        if self.peek() == "^":
            self.take()
            e = self.atom()
            if e.denominator != 1 or not 0 <= e <= 6:
                raise ValueError("power")
            v = v ** int(e)
        return v

    def atom(self):
        t = self.peek()
        if t == "(":
            self.take()
            v = self.total()
            if self.peek() != ")":
                raise ValueError("bracket")
            self.take()
            return v
        if t == "-":
            self.take()
            return -self.atom()
        if t is None:
            raise ValueError("end")
        if t in VARS:
            self.take()
            return self.values[t]
        if re.match(r"\d", t):
            self.take()
            return Fraction(t)
        raise ValueError("token %r" % t)


_ASSIGN = [{v: Fraction(p, q) for v, p, q in zip(VARS, pp, qq)} for pp, qq in (
    ([3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103],
     [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101]),
    (list(range(2, 28)), [1] * 26),
)]
random.seed(5)
_ASSIGN.append({v: Fraction(random.randint(-50, 50), random.randint(1, 9)) for v in VARS})


def value_key(expr):
    """A fingerprint of an expression's value: equal fingerprints mean equal values (letters allowed)."""
    s = normalise(expr)
    return tuple(Poly(s, a).run() for a in _ASSIGN)


REMAINDER = re.compile(r"^(.+)÷(.+)=\s*(\d+)\s+remainder\s+(\d+)\s*$")


def squash(text):
    return re.sub(r"\s+", " ", text).strip()


def claim_problems(claim, source_text=""):
    """Problems with a declared sum: [] when it is exactly true, or quoted verbatim from the question or steps."""
    if source_text and squash(claim) in source_text:
        return []
    m = REMAINDER.match(claim)
    if m:
        try:
            a, b = value_key(m.group(1)), value_key(m.group(2))
        except (ValueError, KeyError, ZeroDivisionError) as e:
            return ["cannot read %r (%s)" % (claim, e)]
        q, r = int(m.group(3)), int(m.group(4))
        ok = all(x.denominator == 1 and y.denominator == 1 and 0 <= r < y and x == y * q + r for x, y in zip(a, b))
        return [] if ok else ["not true: %s" % claim]
    sides = claim.split("=")
    if len(sides) < 2:
        return ["not a sum (no '='): %r" % claim]
    try:
        keys = [value_key(s) for s in sides]
    except (ValueError, KeyError, ZeroDivisionError) as e:
        return ["cannot read %r (%s)" % (claim, e)]
    out = []
    for i in range(len(sides) - 1):
        if keys[i] != keys[i + 1]:
            out.append("not true: %s = %s" % (sides[i].strip(), sides[i + 1].strip()))
    return out


# ── An option's own value ────────────────────────────────────────────────────

CURRENCY = re.compile(r"^(?:Rs\.?|₹)\s*")
WORD = re.compile(r"[A-Za-z]{2,}")


def option_value(text):
    """The value an option denotes, as a fingerprint, or None when it is not a plain number/expression."""
    t = CURRENCY.sub("", text.strip())
    if ":" in t:
        return None  # a time or a ratio
    t = re.sub(r"^([−-]?[\d.,/]+)\s+[A-Za-z]\.?$", r"\1", t)  # a one-letter unit: "100 m", "5 g"
    if WORD.search(t):
        # Strip trailing unit words ("cm", "sq. cm", "km/hr", "years", "m²"); letters left inside mean words.
        t = re.sub(r"\s*(?:sq\.\s*)?[A-Za-z][A-Za-z./²³]*(?:\s+[A-Za-z][A-Za-z./²³]*)*\s*$", "", t)
        if not t or re.search(r"[A-Za-z]", t):
            return None
    t = t.replace("°", "").replace("%", "").strip()
    m = re.fullmatch(r"(−|-)?(\d+)\s+(\d+)/(\d+)", t)
    if m:
        v = Fraction(int(m.group(2))) + Fraction(int(m.group(3)), int(m.group(4)))
        v = -v if m.group(1) else v
        return tuple(v for _ in _ASSIGN)
    m = re.fullmatch(r"(−|-)?(\d+)\s*([½¼¾⅓⅔])", t)
    if m:
        v = Fraction(int(m.group(2))) + Fraction(normalise(m.group(3)).strip("()"))
        v = -v if m.group(1) else v
        return tuple(v for _ in _ASSIGN)
    try:
        return value_key(t)
    except (ValueError, KeyError, ZeroDivisionError):
        return None


# ── Numbers a note may use ───────────────────────────────────────────────────

NUM = re.compile(r"\d+(?:\.\d+)?")
SMALL = {Fraction(n) for n in range(0, 13)} | {Fraction(100), Fraction(1000), Fraction(60), Fraction(24), Fraction(360), Fraction(180), Fraction(90)}


def nums(text):
    t = ungroup(text)
    for k, v in UNICODE_FRACTIONS.items():
        t = t.replace(k, " %s " % v)
    return [Fraction(m) for m in NUM.findall(t)]


def source_blob(q):
    parts = [q.get("questionText", ""), q.get("questionLatex", "")]
    parts += [o["text"] for o in q["options"]]
    parts += [h for h in q.get("hints") or []]
    parts += [s.get("text", "") + " " + s.get("latex", "") for s in q.get("stepByStep") or []]
    return " | ".join(parts)


def source_numbers(q):
    return set(nums(source_blob(q)))


AMERICAN = re.compile(r"\b(?:color\w*|center\w*|meters?|liters?|centimeters?|kilometers?|millimeters?|favorite\w*"
                      r"|neighbor\w*|behavior\w*|gray|analyz\w*|organiz\w*|realiz\w*|recogniz\w*|theater)\b", re.I)


# ── One record ───────────────────────────────────────────────────────────────

def options_of(q):
    return {o["id"]: o["text"] for o in q["options"]}


def record_problems(qid, r, q):
    out = []
    where = lambda letter: "%s %s" % (qid, letter)  # noqa: E731
    if q is None:
        return ["%s: not a Grade 5 question" % qid]
    if not q.get("source", "").startswith("g5_final_"):
        out.append("%s: not a past-paper row (source %s)" % (qid, q.get("source")))
    if set(r) - {"key", "options", "notes", "calc", "slip"}:
        out.append("%s: unknown fields %s" % (qid, sorted(set(r) - {"key", "options", "notes", "calc", "slip"})))
    if r.get("key") != q["correctAnswer"]:
        out.append("%s: written for key %s, the bank's key is %s" % (qid, r.get("key"), q["correctAnswer"]))
        return out
    if r.get("options") != options_of(q):
        out.append("%s: an option has changed since the notes were written" % qid)
        return out
    notes = r.get("notes") or {}
    if set(notes) != set(LETTERS):
        return out + ["%s: needs a note for each of A, B, C, D" % qid]
    calc = r.get("calc") or {}
    slip = r.get("slip") or []
    if set(calc) - set(LETTERS) or set(slip) - set(LETTERS) or q["correctAnswer"] in slip:
        out.append("%s: calc/slip letters must be options other than the key (slip)" % qid)
    answer_text = options_of(q)[q["correctAnswer"]]
    sources = source_numbers(q)
    source_text = squash(source_blob(q))
    for letter in LETTERS:
        note = notes[letter]
        w = where(letter)
        keyed = letter == q["correctAnswer"]
        if not isinstance(note, str) or not note.strip():
            out.append("%s: empty note" % w)
            continue
        words = len(note.split())
        if words > MAX_WORDS:
            out.append("%s: %d words, limit %d" % (w, words, MAX_WORDS))
        if len(note) > MAX_CHARS:
            out.append("%s: %d characters, limit %d" % (w, len(note), MAX_CHARS))
        if keyed != note.startswith("Yes!"):
            out.append("%s: %s" % (w, "the keyed note starts 'Yes!'" if keyed else "only the keyed note starts 'Yes!'"))
        if re.search(r"\b(?:wrong|incorrect|failed|fail|error)\b", note, re.I):
            out.append("%s: a word the tone rule bans" % w)
        if re.search(r"\b(?:hmm+|recheck|re-check|oops|but option|option [A-D])\b", note, re.I):
            out.append("%s: drafting, or names an option letter" % w)
        if AMERICAN.search(note):
            out.append("%s: American spelling (%s)" % (w, AMERICAN.search(note).group(0)))
        rule = gate_rule(note, True) if keyed else gate_rule(note, False, answer_text)
        if rule:
            out.append("%s: the app's note gate would hide it (%s)" % (w, rule))
        # Sums: every one declared, verbatim, and exactly true.
        claims = calc.get(letter) or []
        covered = [False] * len(note)
        claim_nums = set()
        for c in claims:
            at = note.find(c)
            if at < 0:
                out.append("%s: declared sum not in the note: %r" % (w, c))
                continue
            for i in range(at, at + len(c)):
                covered[i] = True
            out += ["%s: %s" % (w, p) for p in claim_problems(c, source_text)]
            first = nums(c.split("=")[0])
            claim_nums |= set(nums(c))
            loose = [x for x in first if x not in sources and x not in SMALL]
            if loose:
                claim_nums_other = set()
                for c2 in claims:
                    if c2 != c:
                        claim_nums_other |= set(nums(c2))
                loose = [x for x in loose if x not in claim_nums_other]
            if loose:
                out.append("%s: sum %r starts from a number not in the question or steps (%s)" % (w, c, ", ".join(str(x) for x in loose)))
        for i, ch in enumerate(note):
            if ch in "=≈" and not covered[i]:
                out.append("%s: an '%s' outside a declared sum" % (w, ch))
                break
        for bad in false_arithmetic(note):
            out.append("%s: sum not true: %s" % (w, bad))
        # Numbers outside the sums come from the question.
        outside = "".join(" " if covered[i] else ch for i, ch in enumerate(note))
        loose = sorted({x for x in nums(outside) if x not in sources and x not in SMALL and x not in claim_nums})
        if loose:
            out.append("%s: numbers not in the question, options, hints or steps: %s" % (w, ", ".join(str(x) for x in loose)))
        # A named slip: its sum ends exactly at this option's value.
        if letter in slip:
            target = option_value(options_of(q)[letter])
            if target is None:
                out.append("%s: option %r has no plain value, so a slip cannot be checked" % (w, options_of(q)[letter]))
            else:
                ends = []
                for c in claims:
                    if squash(c) in source_text and claim_problems(c):
                        continue
                    m = REMAINDER.match(c)
                    try:
                        ends.append(value_key(m.group(3) if m else c.split("=")[-1]))
                    except (ValueError, KeyError, ZeroDivisionError):
                        pass
                if target not in ends:
                    out.append("%s: named slip, but no declared sum ends at the option's value %r" % (w, options_of(q)[letter]))
    return out


def steps_reach_key(q):
    """Whether the last step states the keyed answer's numbers (the check.py rule): a row-level sanity flag."""
    answer = set(nums(options_of(q)[q["correctAnswer"]]))
    last = (q.get("stepByStep") or [{}])[-1]
    return not answer or answer <= set(nums(last.get("text", "") + " " + last.get("latex", "")))


# ── Main ─────────────────────────────────────────────────────────────────────

def load(path):
    with io.open(path, encoding="utf-8") as f:
        return json.load(f)


def load_records(year=None):
    records = {}
    problems = []
    pattern = "%s.json" % year if year else "20[0-9][0-9].json"
    for path in sorted(glob.glob(os.path.join(RECORDS, pattern))):
        for qid, r in load(path).items():
            if qid in records:
                problems.append("%s: recorded twice" % qid)
            records[qid] = r
    return records, problems


def has_notes(q):
    return any((v or "").strip() for v in (q.get("misconceptions") or {}).values())


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--year")
    parser.add_argument("--show")
    parser.add_argument("--max", type=int, default=80)
    args = parser.parse_args()

    questions = bank.load_bank()
    g5 = {q["id"]: q for q in questions if q.get("topicId") == "grade5"}
    if args.show:
        q = g5.get(args.show)
        print(json.dumps({k: q.get(k) for k in ("id", "source", "questionText", "options", "correctAnswer", "stepByStep", "misconceptions")},
                         ensure_ascii=False, indent=1))
        return

    records, problems = load_records(args.year)
    skipped = load(SKIPPED) if os.path.exists(SKIPPED) else {}
    for qid in set(records) & set(skipped):
        problems.append("%s: both recorded and skipped" % qid)
    kinds = {"keyed": 0, "slip": 0, "general": 0}
    for qid in sorted(records):
        r = records[qid]
        problems += record_problems(qid, r, g5.get(qid))
        for letter in LETTERS:
            k = "keyed" if letter == r.get("key") else "slip" if letter in (r.get("slip") or []) else "general"
            kinds[k] += 1

    changed = same = 0
    for qid in sorted(records):
        q = g5.get(qid)
        if q is None:
            continue
        notes = {k: records[qid]["notes"][k] for k in LETTERS} if set(records[qid].get("notes", {})) == set(LETTERS) else None
        if notes is None:
            continue
        if q.get("misconceptions") == notes:
            same += 1
        elif has_notes(q):
            problems.append("%s: the bank already has other notes for this question; not overwritten" % qid)
        else:
            q["misconceptions"] = dict(notes)
            changed += 1

    papers = [q for q in g5.values() if q.get("source", "").startswith("g5_final_")]
    left = [q["id"] for q in papers if not has_notes(q)]
    off_key = sorted(qid for qid in records if qid in g5 and not steps_reach_key(g5[qid]))
    long_notes = sum(1 for r in records.values() for n in (r.get("notes") or {}).values() if len(n.split()) > 35)
    print("Grade 5 past-paper notes: %d records (%d notes: %d keyed, %d name a checked slip, %d general); %d skipped"
          % (len(records), sum(kinds.values()), kinds["keyed"], kinds["slip"], kinds["general"], len(skipped)))
    print("  would set notes on %d questions (%d already as recorded); %d past-paper rows would still have none"
          % (changed, same, len(left)))
    print("  notes over 35 words: %d" % long_notes)
    if off_key:
        print("  note: %d recorded rows whose last step does not repeat the keyed answer's numbers: %s" % (len(off_key), ", ".join(off_key)))
    if problems:
        print("\n%d PROBLEMS, nothing written" % len(problems))
        for p in problems[:args.max]:
            print("  " + p)
        if len(problems) > args.max:
            print("  ... and %d more (use --max)" % (len(problems) - args.max))
        sys.exit(1)
    if not args.write:
        print("all checks passed; nothing written (use --write)")
        return
    if args.year:
        sys.exit("--write applies every year's records: run it without --year")
    written = bank.save_bank(questions)
    print("all checks passed; wrote %d bank files" % len(written))


if __name__ == "__main__":
    main()
