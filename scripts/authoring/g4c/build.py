"""Grade 4 authoring pass C: build the new questions for angles, triangles, quadrilaterals,
circle, counting and data handling, with their lessons and narration.

    python -X utf8 scripts/authoring/g4c/build.py            # check only: build everything, write nothing
    python -X utf8 scripts/authoring/g4c/build.py --write    # check, then write the bank, lessons and narration
    python -X utf8 scripts/authoring/g4c/build.py --report   # counts per topic, level, type and board

Ids are G4D_<TOPIC>_nnn, numbered in the order the templates produce them. The source is
'g4_authored' (the same as the G4A_ rows). Every answer is computed by a template in
g4c_<topic>.py, derived a second way and asserted (g4c_lib.item). Nothing is hand-typed.

Checks (both modes; --write refuses to write if any fails): no text repeats the bank or this pass;
every lesson passes scripts/teach/validate.py and every narration entry scripts/speech/validate.py;
every wrong option's note passes scripts/authoring/g4_notes.py (it writes the slip's sum that
gives the option, names the question's own number, or is a true "Check it" sum for that number).

What --write touches:
  data/bank/grade4/<topic>.json (through scripts/bank/bank.py save_bank, which also keeps
    data/bank/_meta.json and src/data/bank/seedIds.json in step)
  data/teach/parts/g4d-<topic>.json              this pass's lessons (whole file)
  data/question-speech/parts-g4/<topic>.json     this pass's G4D_ entries merged in (others kept)
Afterwards rebuild the served files and the Grade 4 Living Maths map:
    python -X utf8 scripts/teach/validate.py --build
    python -X utf8 scripts/speech/validate.py --build
    LIVING_MAP_WRITE=1 npx vitest run src/lib/__tests__/livingCensusG4.test.ts
Unit checks for the templates: python -X utf8 scripts/authoring/g4c/test_g4c.py

Careful: scripts/speech/g4/<topic>.py regenerates a whole narration part from the bank with
its own rules; run it after this pass and the G4D_ entries get that rule narration instead.
Run this build again (with --write) afterwards to put them back.
"""
import argparse
import collections
import importlib.util
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import g4c_lib as lib  # noqa: E402
import bank  # noqa: E402  (path set by g4c_lib)

import g4c_angles  # noqa: E402
import g4c_triangles  # noqa: E402
import g4c_quads  # noqa: E402
import g4c_circle  # noqa: E402
import g4c_counting  # noqa: E402
import g4c_data  # noqa: E402

ROOT = lib.ROOT
# node, id word, database pool, sub-topic label (as the G4A_ rows of the same topic), module
TOPICS = [
    ("gr4_angles", "ANGLES", "ch18", "Angles", g4c_angles),
    ("gr4_triangles", "TRIANGLES", "ch19", "Triangles", g4c_triangles),
    ("gr4_quads", "QUADS", "ch20", "Quadrilaterals", g4c_quads),
    ("gr4_circle", "CIRCLE", "ch21", "Circle", g4c_circle),
    ("gr4_counting", "COUNTING", "grade4", "Grade 4 — Counting & Arrangements", g4c_counting),
    ("gr4_data", "DATA", "dh", "Data Handling & Graphs", g4c_data),
]
PREFIX = "G4D_"
TEACH_PART = os.path.join(ROOT, "data", "teach", "parts", "g4d-%s.json")
SPEECH_PART = os.path.join(ROOT, "data", "question-speech", "parts-g4", "%s.json")


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def checkers():
    teach = _load("g4c_teach_validate", os.path.join(ROOT, "scripts", "teach", "validate.py"))
    speech = _load("g4c_speech_validate", os.path.join(ROOT, "scripts", "speech", "validate.py"))
    return teach, speech


def key_positions(node, n):
    """Balanced answer letters: each of A-D about n/4 times, in a stable shuffled order."""
    seq = [i % 4 for i in range(n)]
    r = lib.rng("keys", node)
    r.shuffle(seq)
    return seq


def build_all():
    out = []   # (node, row, lesson, speech, item)
    for node, word, pool, label, mod in TOPICS:
        items = mod.build()
        keys = key_positions(node, len(items))
        # Some lessons need the key among the first options they list (the pairs board shows at
        # most three pairs): swap letters with an unconstrained question, so the balance holds.
        for i, it in enumerate(items):
            top = it.get("key_max")
            if top is None or keys[i] <= top:
                continue
            j = next(j for j, o in enumerate(items) if o.get("key_max") is None and keys[j] <= top)
            keys[i], keys[j] = keys[j], keys[i]
        for i, it in enumerate(items):
            qid = "%s%s_%03d" % (PREFIX, word, i + 1)
            row = lib.to_row(qid, node, pool, label, it, keys[i])
            if callable(it["beats"]):
                # A lesson that lists the choices needs them in their final order.
                it["beats"] = it["beats"]([o["text"] for o in row["options"]])
            out.append((node, row, lib.lesson_of(it), lib.speech_of(row, it), it))
    return out


def check(built, existing):
    teach, speech = checkers()
    problems = []
    texts = {q["questionText"].strip().lower() for q in existing if not q["id"].startswith(PREFIX)}
    seen = set()
    for node, row, lesson, spk, it in built:
        qid = row["id"]
        t = row["questionText"].strip().lower()
        if t in texts:
            problems.append("%s: same text as a question already in the bank" % qid)
        if t in seen:
            problems.append("%s: text used twice in this pass" % qid)
        seen.add(t)
        problems += teach.check_script(qid, lesson, row)
        problems += speech.check_entry(qid, spk, row)
        # Every wrong option's note says where its number comes from, truly (g4_notes.py).
        problems += lib.g4_notes.note_problems(row)
    return problems


def report(built):
    by = collections.defaultdict(collections.Counter)
    types = collections.defaultdict(collections.Counter)
    boards = collections.defaultdict(collections.Counter)
    for node, row, lesson, spk, it in built:
        by[node][row["difficulty"]] += 1
        types[node][it["type"]] += 1
        boards[node][it["board"] or "none"] += 1
    total = collections.Counter()
    for node, *_ in TOPICS:
        n = sum(by[node].values())
        total.update(by[node])
        print("%-14s %3d  E %2d  M %2d  H %2d   boards: %s" % (node, n, by[node]["Easy"], by[node]["Medium"], by[node]["Hard"],
                                                           ", ".join("%s %d" % kv for kv in boards[node].most_common())))
        for t, c in sorted(types[node].items()):
            print("      %-26s %d" % (t, c))
    n = sum(total.values())
    print("TOTAL %d  Easy %d (%.0f%%)  Medium %d (%.0f%%)  Hard %d (%.0f%%)" % (
        n, total["Easy"], 100.0 * total["Easy"] / n, total["Medium"], 100.0 * total["Medium"] / n, total["Hard"], 100.0 * total["Hard"] / n))


def write(built, existing):
    rows = [q for q in existing if not q["id"].startswith(PREFIX)] + [b[1] for b in built]
    changed = bank.save_bank(rows)
    print("bank: %d files written" % len(changed))
    for node, *_ in TOPICS:
        part = {b[1]["id"]: b[2] for b in built if b[0] == node}
        with io.open(TEACH_PART % node, "w", encoding="utf-8", newline="\n") as f:
            json.dump(part, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write("\n")
        path = SPEECH_PART % node
        with io.open(path, encoding="utf-8") as f:
            speech = json.load(f)
        speech = {k: v for k, v in speech.items() if not k.startswith(PREFIX)}
        speech.update({b[1]["id"]: b[3] for b in built if b[0] == node})
        with io.open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump({k: speech[k] for k in sorted(speech)}, f, ensure_ascii=False, indent=1)
            f.write("\n")
    print("lessons and narration written for %d questions" % len(built))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--report", action="store_true")
    ap.add_argument("--max", type=int, default=60)
    args = ap.parse_args()
    existing = bank.load_bank()
    if any(q["id"].startswith(PREFIX) for q in existing if q.get("source") != "g4_authored"):
        sys.exit("an id starting %s belongs to someone else" % PREFIX)
    built = build_all()
    if args.report:
        report(built)
    problems = check(built, existing)
    if problems:
        print("%d PROBLEMS" % len(problems))
        for p in problems[:args.max]:
            print("  " + p)
        sys.exit(1)
    print("%d questions pass every check" % len(built))
    if args.write:
        write(built, existing)


if __name__ == "__main__":
    main()
