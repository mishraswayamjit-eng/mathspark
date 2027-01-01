"""Check the g4b questions on disk against their generators.

    python -X utf8 scripts/authoring/g4b/check.py

Runs every generator again (each one asserts its answer two independent ways while it runs) and
checks that:
  - every G4_C_ row in the bank, every lesson in data/teach/parts/g4c-*.json and every narration
    entry is exactly what the generators make now (nobody hand-edited the JSON, and the build is
    reproducible);
  - the checks build.py runs before writing still pass (options, key, hints and steps, the
    wrong-option note rule of scripts/authoring/g4_notes.py, lesson, narration);
  - each topic has at least 6 question types and no type has more than 8 questions.
Exit code 1 on any failure.
"""
import collections
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build  # noqa: E402
from lib import PREFIX  # noqa: E402


def main():
    fx, tc, sc = build.checkers()
    bank_rows = {q["id"]: q for q in build.bank.load_bank() if q["id"].startswith(PREFIX)}
    seen = set()
    fails = []
    for topic in build.TOPICS:
        made = build.make_topic(topic, fx)
        slots = build.key_slots(topic, len(made))
        with io.open(os.path.join(build.TEACH, "g4c-%s.json" % topic), encoding="utf-8") as f:
            lessons = json.load(f)
        with io.open(os.path.join(build.SPEECH, "%s.json" % topic), encoding="utf-8") as f:
            speech = json.load(f)
        kinds = collections.Counter()
        for (qid, q), slot in zip(made, slots):
            seen.add(qid)
            kinds[q.kind] += 1
            row = build.to_row(qid, topic, q, slot)
            lesson = build.to_lesson(qid, q)
            sp = build.to_speech(row)
            disk = dict(bank_rows.get(qid) or {})
            if {k: disk.get(k) for k in row} != row:
                fails.append("%s: the bank row differs from its generator" % qid)
            if lessons.get(qid) != lesson:
                fails.append("%s: the lesson differs from its generator" % qid)
            if speech.get(qid) != sp:
                fails.append("%s: the narration differs from its generator" % qid)
            fails += build.problems_of(row, q, lesson, sp, fx, tc, sc)
        if len(kinds) < 6:
            fails.append("%s: only %d question types" % (topic, len(kinds)))
        for k, n in kinds.items():
            if n > 8:
                fails.append("%s: type %s has %d questions (at most 8)" % (topic, k, n))
    extra = sorted(set(bank_rows) - seen)
    if extra:
        fails.append("rows in the bank that no generator makes: %s" % ", ".join(extra[:10]))
    if fails:
        print("%d FAILURES" % len(fails))
        for f in fails[:60]:
            print("  " + f)
        sys.exit(1)
    print("all %d g4b questions match their generators and pass the checks" % len(seen))


if __name__ == "__main__":
    main()
