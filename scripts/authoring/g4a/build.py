"""Build writer A's new Grade 4 questions (Release 4.1) and write them everywhere they belong.

    python -X utf8 scripts/authoring/g4a/build.py            # check only, print counts
    python -X utf8 scripts/authoring/g4a/build.py --write    # check, then write
    python -X utf8 scripts/authoring/g4a/build.py --probe F  # also write a probe file for the Living Maths census

With --write:
  - the bank rows (ids G4B_<TOPIC>_nnn, source 'g4_authored') go into data/bank/grade4/ by bank.save_bank;
  - the lessons go into data/teach/parts/g4b-<topic>.json (checked by scripts/teach/validate.py);
  - the narration is merged into data/question-speech/parts-g4/<topic>.json (checked by the speech checker).
Then run, from the repo root:
    python -X utf8 scripts/bank/check.py
    python -X utf8 scripts/teach/validate.py --build
    python -X utf8 scripts/speech/validate.py --build

Checks made here, on every question, before anything is written (any failure stops the build):
  - the generator's own asserts (answer found two ways; each wrong choice differs from the key);
  - four different choices; for "which of these" questions, exactly one choice passes the test;
  - every sum written out in the question, hints, steps and notes is true;
  - every wrong option's note says where its number comes from and is true for it
    (scripts/authoring/g4_notes.py note_problems: the sum the slip makes, a number in the
    question, or a "Check it" sum);
  - no hint states the answer; the last step does;
  - no word the tone rule bans; no question text repeats another question of this set or any
    question already in the bank, in any grade (texts compared once lower-cased, with
    everything but letters and digits taken out);
  - the lesson passes the teach checker; the narration passes the speech checker.
"""
import argparse
import collections
import importlib
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "scripts", "bank"))
import bank  # noqa: E402

import importlib.util  # noqa: E402


def _load(name, *path):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, *path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


fixes_check = _load("g4b_fixes_check", "scripts", "fixes", "check.py")       # false_arithmetic, answer_numbers
teach_check = _load("g4b_teach_check", "scripts", "teach", "validate.py")    # check_script, check_line
speech_check = _load("g4b_speech_check", "scripts", "speech", "validate.py")  # check_entry, source_strings
g4_notes = _load("g4b_g4_notes", "scripts", "authoring", "g4_notes.py")       # note_problems

from lib import spoken  # noqa: E402

MODULES = ["t_factors", "t_operations", "t_numbers", "t_fractions", "t_decimals", "t_squares"]
PREFIX = "G4B_"
SOURCE = "g4_authored"
LETTERS = "ABCD"
BANNED = re.compile(r"\b(wrong|incorrect|failed|fail|error)\b", re.I)

TOPICS = {
    "gr4_numbers": ("NUMBERS", "ch01-05", "Number System & Place Value"),
    "gr4_factors": ("FACTORS", "ch06", "Factors & Multiples"),
    "gr4_fractions": ("FRACTIONS", "ch07-08", "Fractions"),
    "gr4_operations": ("OPERATIONS", "ch09-10", "Operations & BODMAS"),
    "gr4_decimals": ("DECIMALS", "ch11", "Decimal Fractions"),
    "gr4_squares": ("SQUARES", "grade4", "Grade 4 — Squares & Square Roots"),
}
TEACH_PART = os.path.join(ROOT, "data", "teach", "parts", "g4b-%s.json")
SPEECH_PART = os.path.join(ROOT, "data", "question-speech", "parts-g4", "%s.json")


def norm_text(t):
    return re.sub(r"[^a-z0-9]+", " ", t.lower()).strip()


def to_row(qid, node, q):
    short, topic_id, label = TOPICS[node]
    at = int(__import__("hashlib").md5(qid.encode()).hexdigest(), 16) % 4
    texts = [w for w, _ in q.wrong]
    notes = [n for _, n in q.wrong]
    texts.insert(at, q.answer)
    notes.insert(at, q.right_note)
    steps = []
    for i, (text, latex) in enumerate(q.steps):
        s = {"step": i + 1, "text": text}
        if latex:
            s["latex"] = latex
        steps.append(s)
    return {
        "id": qid, "node": node, "topicId": topic_id, "subTopic": label, "difficulty": q.diff,
        "questionText": q.text, "questionLatex": "",
        "options": [{"id": LETTERS[i], "text": t} for i, t in enumerate(texts)],
        "correctAnswer": LETTERS[at],
        "hints": list(q.hints), "stepByStep": steps,
        "misconceptions": {LETTERS[i]: n for i, n in enumerate(notes)},
        "source": SOURCE,
    }


def row_problems(row, q):
    out = []
    qid = row["id"]
    every = [row["questionText"]] + row["hints"] + [s["text"] for s in row["stepByStep"]] + list(row["misconceptions"].values())
    every += [o["text"] for o in row["options"]]
    for t in every:
        if BANNED.search(t):
            out.append("%s: a banned word in %r" % (qid, t))
    for t in row["hints"] + [s["text"] for s in row["stepByStep"]] + list(row["misconceptions"].values()):
        bad = fixes_check.false_arithmetic(t)
        if bad:
            out.append("%s: untrue sum %s in %r" % (qid, bad, t))
    for s in row["stepByStep"]:
        if s.get("latex"):
            bad = teach_check.check_line(s["latex"].replace("\\times", "×").replace("\\div", "÷"), None, None)
            if bad and "not plain maths" not in bad:
                out.append("%s: step maths %r %s" % (qid, s["latex"], bad))
    giveaway = fixes_check.answer_numbers(row)
    for h in row["hints"]:
        if giveaway & fixes_check.numbers_in(h):
            out.append("%s: a hint gives the answer away: %r" % (qid, h))
    key = fixes_check.correct_text(row)
    key_numbers = fixes_check.numbers_in(key)
    last = row["stepByStep"][-1]["text"] + " " + row["stepByStep"][-1].get("latex", "")
    if key_numbers and not key_numbers <= fixes_check.numbers_in(last):
        out.append("%s: the last step does not state the answer %r" % (qid, key))
    if not (2 <= len(row["stepByStep"]) <= 5):
        out.append("%s: needs 2 to 5 steps" % qid)
    out += g4_notes.note_problems(row)
    if q.answer_check is not None:
        passing = [o["text"] for o in row["options"] if q.answer_check(o["text"])]
        if passing != [key]:
            out.append("%s: the test passes %r, not only the key %r" % (qid, passing, key))
    return out


def speech_entry(row):
    src = speech_check.source_strings(row)
    return {
        "q": spoken(src["q"]),
        "options": [spoken(o) for o in src["options"]],
        "hints": [spoken(h) for h in src["hints"]],
        "steps": [spoken(s) for s in src["steps"]],
    }


def collect():
    """{node: [Q, ...]} from every generator module, in order."""
    out = collections.OrderedDict()
    for name in MODULES:
        path = os.path.join(HERE, name + ".py")
        if not os.path.exists(path):
            continue
        mod = importlib.import_module(name)
        out.setdefault(mod.TOPIC, []).extend(mod.items())
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--probe", help="write {id,node,keyed,beats} rows to this JSON file")
    ap.add_argument("--only", help="only this topic (for speed while writing)")
    args = ap.parse_args()

    questions = bank.load_bank()
    old = [q for q in questions if not q["id"].startswith(PREFIX)]
    # Every question of every grade: a new question must not repeat any of them word for word.
    seen = {norm_text(q.get("questionText") or "") for q in old}

    made = collect()
    rows, lessons, speech, problems = [], collections.defaultdict(dict), collections.defaultdict(dict), []
    for node, qs in made.items():
        if args.only and node != args.only:
            continue
        short = TOPICS[node][0]
        for i, q in enumerate(qs, 1):
            qid = "%s%s_%03d" % (PREFIX, short, i)
            row = to_row(qid, node, q)
            problems += row_problems(row, q)
            t = norm_text(row["questionText"])
            if t in seen:
                problems.append("%s: the question text is already in the bank" % qid)
            seen.add(t)
            script = {"origin": "authored", "beats": q.beats}
            if q.check:
                script = {"origin": "authored", "check": q.check, "beats": q.beats}
            problems += teach_check.check_script(qid, script, row)
            entry = speech_entry(row)
            problems += speech_check.check_entry(qid, entry, row)
            rows.append((node, q, row))
            lessons[node][qid] = script
            speech[node][qid] = entry

    # Summary.
    by = collections.defaultdict(collections.Counter)
    types = collections.defaultdict(collections.Counter)
    for node, q, row in rows:
        by[node][q.diff] += 1
        types[node][q.qtype] += 1
    for node in by:
        c = by[node]
        print("%-16s %3d  (Easy %d, Medium %d, Hard %d)  %d types" % (node, sum(c.values()), c["Easy"], c["Medium"], c["Hard"], len(types[node])))
        for t, n in sorted(types[node].items()):
            print("      %-28s %d" % (t, n))
    total = collections.Counter()
    for c in by.values():
        total.update(c)
    print("ALL %d  (Easy %d, Medium %d, Hard %d)" % (sum(total.values()), total["Easy"], total["Medium"], total["Hard"]))
    keys = collections.Counter(row["correctAnswer"] for _, _, row in rows)
    print("keys:", dict(sorted(keys.items())))

    if problems:
        print("\n%d PROBLEMS" % len(problems))
        for p in problems[:400]:
            print("  " + p)
        sys.exit(1)

    if args.probe:
        with io.open(args.probe, "w", encoding="utf-8") as f:
            json.dump([{"id": row["id"], "node": node, "keyed": fixes_check.correct_text(row), "beats": q.beats, "qtype": q.qtype}
                       for node, q, row in rows], f, ensure_ascii=False)
        print("probe rows written: %d" % len(rows))

    if not args.write:
        print("checks passed (nothing written; use --write)")
        return
    if args.only:
        sys.exit("--write needs every topic; drop --only")

    bank.save_bank(old + [row for _, _, row in rows])
    for node in TOPICS:
        path = TEACH_PART % node
        with io.open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(dict(sorted(lessons[node].items())), f, ensure_ascii=False, indent=1)
            f.write("\n")
        spath = SPEECH_PART % node
        with io.open(spath, encoding="utf-8") as f:
            part = json.load(f)
        part = {k: v for k, v in part.items() if not k.startswith(PREFIX)}
        part.update(speech[node])
        with io.open(spath, "w", encoding="utf-8", newline="\n") as f:
            json.dump(dict(sorted(part.items())), f, ensure_ascii=False, indent=1)
            f.write("\n")
    print("wrote %d questions, their lessons and their narration" % len(rows))


if __name__ == "__main__":
    main()
