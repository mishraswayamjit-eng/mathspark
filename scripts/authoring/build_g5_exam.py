"""Build the Grade 5 exam-level questions (ids G5B_*) for Speed, Profit & loss, Simple interest and Area.

    python -X utf8 scripts/authoring/build_g5_exam.py            # generate and check everything, write nothing
    python -X utf8 scripts/authoring/build_g5_exam.py --write    # ... then write the bank, lessons and narration
    python -X utf8 scripts/authoring/build_g5_exam.py --show G5B_SPEED_001

Every answer is computed by the type functions in g5_exam_*.py with exact arithmetic and
checked a second way; every question passes the repo's own checkers (see examlib.py).
The output is deterministic (fixed seed), so running it again rewrites the same files.

Writes (with --write):
  data/bank/grade5/<topic>.json             through scripts/bank/bank.py save_bank (rows G5B_*)
  data/teach/parts/authored-05-exam.json    "Explain it to me" lessons
  data/question-speech/parts/<topic>.json   narration, merged into the topic part files
Then run, to rebuild what the app serves:
  python -X utf8 scripts/teach/validate.py --build
  python -X utf8 scripts/speech/validate.py --build

Never edit the written JSON by hand: change a generator and run this again.
"""
import argparse
import collections
import io
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import examlib  # noqa: E402
from examlib import ID_PREFIX, ROOT, AuthoringError, Retry, assemble, bank, speech_common  # noqa: E402

import g5_exam_speed  # noqa: E402

TOPICS = [g5_exam_speed]
for name in ("g5_exam_profitloss", "g5_exam_interest", "g5_exam_area"):
    try:
        TOPICS.append(__import__(name))
    except ModuleNotFoundError:
        pass

SEED = 20270101
MAX_PER_TEMPLATE = 6
TEACH_PART = os.path.join(ROOT, "data", "teach", "parts", "authored-05-exam.json")
SPEECH_PARTS = os.path.join(ROOT, "data", "question-speech", "parts")


def build():
    existing_texts = {q["questionText"].strip().lower() for q in bank.load_bank(5) if not q["id"].startswith(ID_PREFIX)}
    rows, lessons, speech, meta = [], {}, {}, []
    for mod in TOPICS:
        rng = random.Random("%s:%s" % (SEED, mod.NODE))
        number = 0
        slots = []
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
                if it["key"] in keys or per_tpl[tpl] >= MAX_PER_TEMPLATE:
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
                    row, les, sp = assemble(mod.NODE, number, type_id, tpl, difficulty, it, slot)
                except Retry:
                    number -= 1
                    slots.append(slot)
                    continue
                keys.add(it["key"])
                per_tpl[tpl] += 1
                made += 1
                rows.append(row)
                lessons[row["id"]] = les
                speech[row["id"]] = sp
                meta.append((row["id"], mod.NODE, type_id, tpl, difficulty))
    return rows, lessons, speech, meta


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1) + "\n"


def write(rows, lessons, speech):
    questions = [q for q in bank.load_bank() if not q["id"].startswith(ID_PREFIX)]
    bank.save_bank(questions + rows)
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


def report(meta):
    by = collections.Counter((m[1], m[4]) for m in meta)
    types = collections.defaultdict(collections.Counter)
    tpls = collections.Counter((m[1], m[2], m[3]) for m in meta)
    for m in meta:
        types[m[1]][(m[2], m[4])] += 1
    for node in sorted(types):
        print("%s: %d Medium, %d Hard, %d types, most per template %d" % (
            node, by[(node, "Medium")], by[(node, "Hard")], len(types[node]),
            max(c for (nd, _, _), c in tpls.items() if nd == node)))
        for (t, d), c in sorted(types[node].items(), key=lambda kv: (kv[0][1] != "Medium", kv[0][0])):
            print("    %-24s %-6s %2d" % (t, d, c))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--show")
    args = ap.parse_args()
    rows, lessons, speech, meta = build()
    if args.show:
        r = next(x for x in rows if x["id"] == args.show)
        print(json.dumps(r, ensure_ascii=False, indent=1))
        return
    report(meta)
    print("%d questions built and checked" % len(rows))
    if args.write:
        write(rows, lessons, speech)
        print("written")


if __name__ == "__main__":
    main()
