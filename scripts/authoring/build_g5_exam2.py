"""Build the second round of Grade 5 exam-level questions (ids G5C_*), by script.

    python -X utf8 scripts/authoring/build_g5_exam2.py                 # generate and check everything, write nothing
    python -X utf8 scripts/authoring/build_g5_exam2.py --only gr5_angles   # one topic (same rows as the full build)
    python -X utf8 scripts/authoring/build_g5_exam2.py --write         # ... then write the bank, lessons and narration
    python -X utf8 scripts/authoring/build_g5_exam2.py --show G5C_ANGLES_001
    python -X utf8 scripts/authoring/build_g5_exam2.py --dump <file>   # rows + lessons as JSON (for the Living probe)
    python -X utf8 scripts/authoring/build_g5_exam2.py --audit-g5b     # the strict note checks, run over round one's rows

Same method as round one (build_g5_exam.py, examlib.py), with stricter notes: every wrong
choice is a slip (text, note, calc) whose arithmetic the build recomputes from the string and
compares with the number shown (examlib.strict_problems). Every answer is computed by the type
functions in g5c_*.py with exact arithmetic and checked a second way; every question passes
the repo's own checkers (scripts/fixes/check.py, scripts/teach/validate.py,
scripts/speech/validate.py, the kind-note rules). No question text may repeat one already in
the bank in any grade. The output is deterministic (fixed seed): running it again rewrites the
same files byte for byte. Nothing here calls a model or the network.

Also enforced per topic: the counts in TARGETS, at least 8 question types, no type more than
6 times, four distinct choices, the keyed letter spread evenly (each run of four questions
uses A, B, C and D once).

Writes (with --write):
  data/bank/grade5/<topic>.json             through scripts/bank/bank.py save_bank (rows G5C_*)
  data/teach/parts/authored-06-exam-g5c.json   "Explain it to me" lessons
  data/question-speech/parts/<topic>.json   narration, merged into the topic part files
Then run, to rebuild what the app serves:
  python -X utf8 scripts/teach/validate.py --build
  python -X utf8 scripts/speech/validate.py --build

Never edit the written JSON by hand: change a generator and run this again.
"""
import argparse
import collections
import importlib
import io
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import examlib  # noqa: E402
from examlib import ROOT, AuthoringError, Retry, assemble, bank, need, speech_common  # noqa: E402

ID_PREFIX = "G5C_"
SEED = 20270102
MAX_PER_TYPE = 6
MIN_TYPES = 8
TEACH_PART = os.path.join(ROOT, "data", "teach", "parts", "authored-06-exam-g5c.json")
SPEECH_PARTS = os.path.join(ROOT, "data", "question-speech", "parts")

# node -> module, and how many questions of each level it must make.
MODULES = [
    ("gr5_area", "g5c_area"),
    ("gr5_angles", "g5c_angles"),
    ("gr5_decimals", "g5c_decimals"),
    ("gr5_triangles", "g5c_triangles"),
    ("gr5_integers", "g5c_integers"),
    ("gr5_interest", "g5c_interest"),
    ("gr5_percentage", "g5c_percentage"),
    ("gr5_operations1", "g5c_operations1"),
]
TARGETS = {
    "gr5_area": {"Medium": 25, "Hard": 20},
    "gr5_angles": {"Medium": 30, "Hard": 20},
    "gr5_decimals": {"Medium": 25, "Hard": 20},
    "gr5_triangles": {"Easy": 12, "Medium": 20, "Hard": 15},
    "gr5_integers": {"Medium": 20, "Hard": 15},
    "gr5_interest": {"Medium": 15},
    "gr5_percentage": {"Medium": 20, "Hard": 15},
    "gr5_operations1": {"Easy": 12},
}


def load_modules(only=None):
    mods = []
    for node, name in MODULES:
        if only and node != only:
            continue
        try:
            mod = importlib.import_module(name)
        except ModuleNotFoundError as e:
            if e.name != name:
                raise
            continue
        need(mod.NODE == node, "%s: NODE is %s, expected %s" % (name, mod.NODE, node))
        mods.append(mod)
    return mods


def build(only=None):
    existing_texts = {q["questionText"].strip().lower() for q in bank.load_bank() if not q["id"].startswith(ID_PREFIX)}
    rows, lessons, speech, meta = [], {}, {}, []
    for mod in load_modules(only):
        rng = random.Random("%s:%s" % (SEED, mod.NODE))
        number = 0
        slots = []
        per_type = collections.Counter()
        for type_id, difficulty, count, fn in mod.TYPES:
            keys, per_tpl = set(), collections.Counter()
            made = 0
            tries = 0
            while made < count:
                tries += 1
                if tries > 4000:
                    raise AuthoringError("%s/%s: could not draw %d clean questions" % (mod.NODE, type_id, count))
                try:
                    tpl, it = fn(rng, made)
                except Retry:
                    continue
                if it["key"] in keys or per_tpl[tpl] >= MAX_PER_TYPE:
                    continue
                text = it["q"].strip().lower()
                if text in existing_texts or any(text == r["questionText"].strip().lower() for r in rows):
                    continue
                if not slots:
                    slots = [0, 1, 2, 3]
                    rng.shuffle(slots)
                number += 1
                slot = slots.pop()
                try:
                    row, les, sp = assemble(mod.NODE, number, type_id, tpl, difficulty, it, slot,
                                            id_prefix=ID_PREFIX, strict=True)
                except Retry:
                    number -= 1
                    slots.append(slot)
                    continue
                keys.add(it["key"])
                per_tpl[tpl] += 1
                per_type[type_id] += 1
                made += 1
                rows.append(row)
                lessons[row["id"]] = les
                speech[row["id"]] = sp
                meta.append((row["id"], mod.NODE, type_id, tpl, difficulty))
        # The topic's shape.
        mine = [m for m in meta if m[1] == mod.NODE]
        got = collections.Counter(m[4] for m in mine)
        need(dict(got) == TARGETS[mod.NODE], "%s: made %s, target %s" % (mod.NODE, dict(got), TARGETS[mod.NODE]))
        need(len(per_type) >= MIN_TYPES, "%s: only %d question types" % (mod.NODE, len(per_type)))
        worst = max(per_type.values())
        need(worst <= MAX_PER_TYPE, "%s: a type is used %d times" % (mod.NODE, worst))
        letters = collections.Counter(r["correctAnswer"] for r in rows if r["node"] == mod.NODE)
        need(max(letters.values()) - min(letters.get(x, 0) for x in "ABCD") <= 1,
             "%s: keyed letters not spread evenly: %s" % (mod.NODE, dict(letters)))
    return rows, lessons, speech, meta


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1) + "\n"


def bank_row(r):
    return {k: v for k, v in r.items() if not k.startswith("_")}


def write(rows, lessons, speech):
    questions = [q for q in bank.load_bank() if not q["id"].startswith(ID_PREFIX)]
    bank.save_bank(questions + [bank_row(r) for r in rows])
    with io.open(TEACH_PART, "w", encoding="utf-8", newline="\n") as f:
        f.write(dump({k: lessons[k] for k in sorted(lessons)}))
    by_topic = collections.defaultdict(dict)
    for r in rows:
        by_topic[speech_common.topic_of(r)][r["id"]] = speech[r["id"]]
    for topic in speech_common.TOPICS:
        path = os.path.join(SPEECH_PARTS, topic + ".json")
        with io.open(path, encoding="utf-8") as f:
            part = json.load(f)
        kept = {k: v for k, v in part.items() if not k.startswith(ID_PREFIX)}
        kept.update({k: by_topic[topic][k] for k in sorted(by_topic[topic])})
        if kept != part:
            with io.open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(dump(kept))


def report(meta, rows):
    by = collections.Counter((m[1], m[4]) for m in meta)
    types = collections.defaultdict(collections.Counter)
    for m in meta:
        types[m[1]][(m[2], m[4])] += 1
    for node in sorted(types):
        letters = collections.Counter(r["correctAnswer"] for r in rows if r["node"] == node)
        print("%s: %s, %d types, keys %s" % (
            node, ", ".join("%d %s" % (by[(node, d)], d) for d in ("Easy", "Medium", "Hard") if by[(node, d)]),
            len({t for t, _ in types[node]}), " ".join("%s%d" % (x, letters[x]) for x in "ABCD")))
        for (t, d), c in sorted(types[node].items(), key=lambda kv: ("EMH".index(kv[0][1][0]), kv[0][0])):
            print("    %-28s %-6s %2d" % (t, d, c))


def audit_g5b():
    """Round one's rows (G5B) through the strict note checks that can run without their slips:
    every sum in a note true, every number a note mentions grounded. Report only."""
    found = 0
    for q in bank.load_bank(5):
        if not q["id"].startswith("G5B_"):
            continue
        texts = [o["text"] for o in q["options"]]
        steps = [s["text"] for s in q["stepByStep"]]
        it = {"q": q["questionText"]}
        slot = "ABCD".index(q["correctAnswer"])
        notes = [q["misconceptions"][x] for x in "ABCD"]
        probs = [p for p in examlib.strict_problems(it, texts, notes, [None] * 4, slot, steps)
                 if "needs its slip" not in p]
        if probs:
            found += 1
            print(q["id"], probs)
    print("%d G5B rows with a note problem" % found)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--show")
    ap.add_argument("--dump")
    ap.add_argument("--audit-g5b", action="store_true")
    args = ap.parse_args()
    if args.audit_g5b:
        audit_g5b()
        return
    need(not (args.write and args.only), "--write always builds every topic; drop --only")
    rows, lessons, speech, meta = build(args.only)
    if args.show:
        r = next(x for x in rows if x["id"] == args.show)
        print(json.dumps(r, ensure_ascii=False, indent=1))
        print(json.dumps(lessons[r["id"]], ensure_ascii=False, indent=1))
        return
    report(meta, rows)
    print("%d questions built and checked" % len(rows))
    if args.dump:
        types = {m[0]: (m[2], m[3]) for m in meta}
        out = []
        for r in rows:
            keyed = r["options"]["ABCD".index(r["correctAnswer"])]["text"]
            out.append({"id": r["id"], "node": r["node"], "type": types[r["id"]][0], "tpl": types[r["id"]][1],
                        "difficulty": r["difficulty"], "keyed": keyed, "questionText": r["questionText"],
                        "beats": lessons[r["id"]]["beats"]})
        with io.open(args.dump, "w", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps(out, ensure_ascii=False))
        print("dumped to", args.dump)
    if args.write:
        write(rows, lessons, speech)
        print("written")


if __name__ == "__main__":
    main()
