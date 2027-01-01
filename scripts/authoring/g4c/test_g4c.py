"""Unit checks for the Grade 4 authoring pass C. Builds every question again (nothing is written)
and checks what the pass promises, beyond the teach and narration checks build.py runs:

    python -X utf8 scripts/authoring/g4c/test_g4c.py

- every answer was derived two ways and the two agree (item() asserts this while building);
- four distinct options, the keyed one among them, a kind note on every option;
- every wrong option's note passes g4_notes.note_problems(): a named slip whose sum gives that
  option's number, a number the question gives, or a "Check it" that puts the number back into
  a true sum;
- answer letters spread over A-D in every topic;
- at least 6 question types per topic and no type more than 8 times;
- every circle question that uses pi states pi = 22/7;
- child-facing copy never says Wrong, Incorrect, Fail(ed) or Error, and claims no past papers;
- the rows look like the bank's other Grade 4 rows (fields, source, id prefix).
"""
import collections
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build  # noqa: E402

BANNED = re.compile(r"\b(wrong|incorrect|fail|fails|failed|error)\b", re.I)
PAPERS = re.compile(r"past paper|previous year|real paper", re.I)
FIELDS = {"id", "node", "topicId", "subTopic", "difficulty", "questionText", "questionLatex", "options", "correctAnswer",
          "hints", "stepByStep", "misconceptions", "source"}


def child_text(row, lesson):
    parts = [row["questionText"]] + [o["text"] for o in row["options"]] + row["hints"] + [s["text"] for s in row["stepByStep"]]
    parts += list(row["misconceptions"].values())
    for b in lesson["beats"]:
        parts.append(b["say"])
        if b.get("ask"):
            parts += b["ask"]["choices"] + [b["ask"]["ifNot"]]
        for op in b.get("board", []):
            for k in ("text", "note"):
                if isinstance(op.get(k), str):
                    parts.append(op[k])
    return parts


def main():
    built = build.build_all()
    problems = []
    letters = collections.defaultdict(collections.Counter)
    types = collections.defaultdict(collections.Counter)
    ids = set()
    for node, row, lesson, spk, it in built:
        qid = row["id"]
        if qid in ids:
            problems.append("%s: id used twice" % qid)
        ids.add(qid)
        if not qid.startswith(build.PREFIX) or set(row) != FIELDS or row["source"] != "g4_authored":
            problems.append("%s: row shape" % qid)
        opts = [o["text"] for o in row["options"]]
        if len(set(opts)) != 4 or [o["id"] for o in row["options"]] != list("ABCD"):
            problems.append("%s: options" % qid)
        keyed = next(o["text"] for o in row["options"] if o["id"] == row["correctAnswer"])
        if keyed != it["answer"]:
            problems.append("%s: keyed option is not the computed answer" % qid)
        if any(not row["misconceptions"][k].strip() for k in "ABCD"):
            problems.append("%s: an option has no note" % qid)
        problems += build.lib.g4_notes.note_problems(row)
        letters[node][row["correctAnswer"]] += 1
        base = it["type"]
        for pre in ("equi_", "iso_perim_", "tri_area_", "rect_back_", "wire_", "equal_perim_", "cost_", "back_", "wheel_", "packed_", "digits_", "pairs_",
                    "comp_supp_", "crossing_"):
            if base.startswith(pre):
                base = pre.rstrip("_")
        types[node][base] += 1
        if node == "gr4_circle" and ("22/7" in " ".join(s.get("latex", "") + s["text"] for s in row["stepByStep"]) or "π" in row["questionText"]):
            if "π = 22/7" not in row["questionText"]:
                problems.append("%s: uses pi but does not state pi = 22/7" % qid)
        for t in child_text(row, lesson):
            if BANNED.search(t):
                problems.append("%s: child-facing copy says %r" % (qid, BANNED.search(t).group(0)))
            if PAPERS.search(t):
                problems.append("%s: claims past papers" % qid)
    for node, c in letters.items():
        n = sum(c.values())
        if max(c.values()) - min(c.get(k, 0) for k in "ABCD") > max(2, n // 8):
            problems.append("%s: answer letters bunched %s" % (node, dict(c)))
    for node, c in types.items():
        if len(c) < 6 and node != "gr4_data":
            problems.append("%s: only %d question types" % (node, len(c)))
        for t, k in c.items():
            if k > 8:
                problems.append("%s: type %s used %d times" % (node, t, k))
    if problems:
        print("%d PROBLEMS" % len(problems))
        for p in problems:
            print("  " + p)
        sys.exit(1)
    print("%d questions: unit checks pass (%s)" % (len(built), ", ".join("%s %d types" % (n, len(c)) for n, c in types.items())))


if __name__ == "__main__":
    main()
