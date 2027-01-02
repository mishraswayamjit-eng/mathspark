"""Give skill-drill questions the question bank's hints, steps and mistake notes.

    python -X utf8 scripts/fixes/drill_teaching.py            # report only: what would change
    python -X utf8 scripts/fixes/drill_teaching.py --write    # write data/skill-drills.json
    python -X utf8 scripts/fixes/drill_teaching.py --check    # exit 1 when a write would change anything
    python -X utf8 scripts/fixes/drill_teaching.py --list     # also list the questions in each group

Every drill question (data/skill-drills.json) is a copy of a bank question, named by its
`sourceId`. The copies were taken in March 2026; many carry placeholder teaching ("Read the
question carefully. What is it asking?", a single step "The answer is C.", a mistake note
"Not quite!"), while the bank row for the same question has since had real hints, worked
steps and notes written and checked.

For each drill question whose bank row has the SAME question text, options (ids and texts)
and keyed answer, each of the three teaching fields is replaced by the bank row's when the
drill's is thin and the bank's is better:

  hints           thin: fewer than two hints that are not boilerplate (GENERIC_HINTS, or a
                  GENERIC_HINT_TEMPLATES line that only names the topic)
  stepByStep      thin: fewer than two steps that are not filler ("Follow BODMAS: ...", a bare
                  "The answer is 48"), or a step that only names an option letter
                  ("The answer is C.", "Answer: A")
  misconceptions  thin: a wrong option's note is missing, a bare placeholder ("Not quite!"),
                  or uses a word the app never says to a child ("Incorrect.")

A drill's question text, options and keyed answer are never changed. Nothing new is written:
content only moves from the bank (already reviewed) to its copy. No model is called.
Deterministic and re-runnable: a second --write changes nothing.
"""
import argparse
import glob
import io
import json
import os
import re
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
DRILLS = os.path.join(ROOT, "data", "skill-drills.json")
BANK_GLOB = os.path.join(ROOT, "data", "bank", "grade*", "*.json")

# Hints that say nothing about the question. Kept in step with GENERIC_HINTS in
# src/lib/drillHelp.ts (the serving rule), compared after norm().
GENERIC_HINTS = {
    "read the question carefully",
    "read the question carefully. what is it asking",
    "read the question carefully. what information is given",
    "read the question carefully and look at any pictures",
    "check your answer by working backwards",
    "check your answer",
    "check if your answer makes sense",
    "think about which formula or method to use",
    "think about which method or formula to use",
    "think step by step",
    "think step by step — what do you know",
    "think step by step — try to work it out",
    "try each answer to see which one fits",
    "apply the formula step by step",
}

# Templated hints that name only the topic (written by a generator for whole batches),
# compared after norm(). Kept in step with GENERIC_HINT_TEMPLATES in src/lib/drillHelp.ts.
GENERIC_HINT_TEMPLATES = [
    re.compile(r"^read the question carefully\. this tests your understanding of [^.]+\. identify what information is given and what you need to find$"),
    re.compile(r"^write down the key formula or relationship for [^.]+\. think step by step about how to connect the given values to the answer$"),
    re.compile(r"^try a simpler version of the problem first, then apply the same method to the actual numbers$"),
    re.compile(r"^try a simpler version with smaller numbers to check your method works, then apply it to the real question$"),
]

# A step that only names an option letter, or is empty filler. Kept in step with
# src/lib/drillHelp.ts.
LETTER_STEP = re.compile(r"^(?:the (?:correct )?answer is|answer:)\s*(?:option\s*)?\(?[A-D]?\)?\s*[.!]?$", re.I)
FILLER_STEP = re.compile(r"^(?:apply the relevant formula or method\b|identify: this is an? .* problem\. note the given information"
                         r"|follow bodmas: brackets, orders, division/multiplication, addition/subtraction\.?$)", re.I)
# A step that only states the answer's value ("The answer is 48"): no working, so it does not
# count as a step of a worked solution (a solution may still end with one).
ANSWER_ONLY_STEP = re.compile(r"^(?:so,? )?the (?:correct |final )?answer is\s*(?:\S+\s*){1,4}[.!]?$", re.I)

# Wrong-option notes that are only a placeholder.
PLACEHOLDER_NOTE = re.compile(r"^(?:not quite|not quite\s*[—–-]\s*try again|try again|correct|well done|well done! correct|)$", re.I)
BANNED = re.compile(r"\b(?:wrong\w*|incorrect\w*|error\w*|fail\w*)\b", re.I)


def norm(text):
    """Lower case, one space, no trailing . ! or ?."""
    t = re.sub(r"\s+", " ", str(text or "")).strip().lower()
    return re.sub(r"[.!?]+$", "", t).strip()


def same_text(a, b):
    return re.sub(r"\s+", " ", str(a or "")).strip() == re.sub(r"\s+", " ", str(b or "")).strip()


def placeholder_hint(h):
    if not isinstance(h, str) or not h.strip():
        return True
    n = norm(h)
    return n in GENERIC_HINTS or any(t.match(n) for t in GENERIC_HINT_TEMPLATES)


def real_hints(hints):
    return [h for h in (hints or []) if not placeholder_hint(h)]


def step_text(s):
    return (s.get("text") or "") if isinstance(s, dict) else str(s or "")


def letter_step(steps):
    return any(LETTER_STEP.match(step_text(s).strip()) for s in (steps or []))


def real_steps(steps):
    out = []
    for s in steps or []:
        t = step_text(s).strip()
        latex = (s.get("latex") or "").strip() if isinstance(s, dict) else ""
        if not t and not latex:
            continue
        if LETTER_STEP.match(t) or FILLER_STEP.match(t) or ANSWER_ONLY_STEP.match(t):
            continue
        out.append(s)
    return out


def hints_thin(hints):
    return len(real_hints(hints)) < 2


def steps_thin(steps):
    return len(real_steps(steps)) < 2 or letter_step(steps)


def notes_thin(q, notes):
    notes = notes if isinstance(notes, dict) else {}
    for o in q["options"]:
        if o["id"] == q["correctAnswer"]:
            continue
        n = notes.get(o["id"])
        if not isinstance(n, str) or PLACEHOLDER_NOTE.match(norm(n)) or BANNED.search(n):
            return True
    return False


def no_help(q):
    """The serving rule in src/lib/drillHelp.ts: no real hint at all, or no worked solution."""
    return len(real_hints(q.get("hints"))) == 0 or steps_thin(q.get("stepByStep"))


def load_bank():
    bank = {}
    for path in sorted(glob.glob(BANK_GLOB)):
        with io.open(path, encoding="utf-8") as f:
            for r in json.load(f):
                if r.get("id"):
                    bank[r["id"]] = r
    return bank


def matches(q, r):
    """Same question: text, LaTeX, options (ids and texts, in order) and keyed answer."""
    if not same_text(q.get("questionText"), r.get("questionText")):
        return "text"
    if not same_text(q.get("questionLatex"), r.get("questionLatex")):
        return "text"
    qo = [(o.get("id"), re.sub(r"\s+", " ", str(o.get("text") or "")).strip()) for o in q.get("options") or []]
    ro = [(o.get("id"), re.sub(r"\s+", " ", str(o.get("text") or "")).strip()) for o in r.get("options") or []]
    if qo != ro:
        return "options"
    if q.get("correctAnswer") != r.get("correctAnswer"):
        return "key"
    return None


def plan(q, r):
    """The bank fields to copy onto drill question q: {field: value}."""
    out = {}
    if hints_thin(q.get("hints")) and len(real_hints(r.get("hints"))) > len(real_hints(q.get("hints"))):
        out["hints"] = r["hints"]
    qs, rs = q.get("stepByStep"), r.get("stepByStep")
    if steps_thin(qs) and not letter_step(rs) and len(real_steps(rs)) > len(real_steps(qs)) and len(real_steps(rs)) >= 2:
        out["stepByStep"] = rs
    if notes_thin(q, q.get("misconceptions")) and isinstance(r.get("misconceptions"), dict) and not notes_thin(r, r.get("misconceptions")):
        out["misconceptions"] = r["misconceptions"]
    return out


def unique_questions(data):
    seen = {}
    for s in data["sessions"]:
        for q in s["questions"]:
            seen.setdefault(q["sourceId"], q)
    return seen


def tally(questions):
    return {
        "placeholder hints (no real hint)": sum(1 for q in questions if not real_hints(q.get("hints"))),
        "thin hints (fewer than 2 real)": sum(1 for q in questions if hints_thin(q.get("hints"))),
        "thin steps": sum(1 for q in questions if steps_thin(q.get("stepByStep"))),
        "letter-only answer step": sum(1 for q in questions if letter_step(q.get("stepByStep"))),
        "placeholder or unkind mistake notes": sum(1 for q in questions if notes_thin(q, q.get("misconceptions"))),
        "no help (served rule)": sum(1 for q in questions if no_help(q)),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--list", action="store_true")
    args = parser.parse_args()

    with io.open(DRILLS, encoding="utf-8") as f:
        raw = f.read()
    data = json.loads(raw)
    bank = load_bank()

    before = unique_questions(data)
    before_tally = tally(before.values())

    not_in_bank, differs, copied, nothing_better = [], [], {}, []
    for sid, q in sorted(before.items()):
        r = bank.get(sid)
        if r is None:
            not_in_bank.append(sid)
            continue
        why = matches(q, r)
        if why:
            differs.append((sid, why))
            continue
        fields = plan(q, r)
        if fields:
            copied[sid] = fields
        elif no_help(q):
            nothing_better.append(sid)

    # Apply to every copy (a question can sit in several sessions; copies are identical).
    changed = 0
    for s in data["sessions"]:
        for q in s["questions"]:
            fields = copied.get(q["sourceId"])
            if not fields:
                continue
            for k, v in fields.items():
                if q.get(k) != v:
                    q[k] = json.loads(json.dumps(v))
                    changed += 1

    after = unique_questions(data)
    after_tally = tally(after.values())
    out = json.dumps(data, indent=2, ensure_ascii=False)

    print("Drill questions: %d unique (%d placed in sessions)" % (len(before), sum(len(s["questions"]) for s in data["sessions"])))
    print("  not in the bank (never served):            %d" % len(not_in_bank))
    print("  bank row differs (text/options/key), kept: %d" % len(differs))
    print("  given bank content:                        %d  (hints %d, steps %d, notes %d)" % (
        len(copied),
        sum(1 for f in copied.values() if "hints" in f),
        sum(1 for f in copied.values() if "stepByStep" in f),
        sum(1 for f in copied.values() if "misconceptions" in f)))
    print("  still no help, bank has nothing better:    %d" % len(nothing_better))
    print("%-40s %8s %8s" % ("unique drill questions with", "before", "after"))
    for k in before_tally:
        print("  %-38s %8d %8d" % (k, before_tally[k], after_tally[k]))

    if args.list:
        print("\nBank row differs:")
        for sid, why in differs:
            print("  %-40s %s" % (sid, why))
        print("\nStill no help (bank has nothing better):")
        for sid in nothing_better:
            print("  " + sid)
        print("\nStill no help (any reason, in bank and matching or not):")
        for sid, q in sorted(after.items()):
            if no_help(q) and sid in bank:
                print("  " + sid)

    if args.check:
        if out != raw:
            print("\ncheck: data/skill-drills.json is out of date (%d field copies pending); run with --write" % changed)
            sys.exit(1)
        print("\ncheck: up to date")
        return
    if args.write:
        if out == raw:
            print("\nNothing to write.")
            return
        with io.open(DRILLS, "w", encoding="utf-8", newline="") as f:
            f.write(out)
        print("\nWrote %s (%d field copies)" % (os.path.relpath(DRILLS, ROOT), changed))


if __name__ == "__main__":
    main()
