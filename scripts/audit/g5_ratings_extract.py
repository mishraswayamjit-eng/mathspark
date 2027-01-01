"""Keep the two independent difficulty ratings of Grade 5 in the repo, in compact form.

    python -X utf8 scripts/audit/g5_ratings_extract.py [<ratings folder>]

The Nov 2026 difficulty pass (commit 9833a9da, brief RATER-BRIEF-G5.md) had every Grade 5 question
rated twice, blind to the label: for each rater the thinking steps (1-5), whether there is a trap,
whether it needs an insight, and a level. Those files live in data/bank-import/difficulty/, which is
kept out of git. This script copies the observations into scripts/audit/data/g5_ratings.json so the
level check (g5_level_check.py) can be re-run anywhere:

    { id: [stepsA, trapA, insightA, levelA, stepsB, trapB, insightB, levelB, tieLevel or ""] }

Default folder: data/bank-import/difficulty under the main checkout (the repo root, or three levels
up when run from a worktree). Changes nothing else.
"""
import glob
import io
import json
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = os.path.join(ROOT, "scripts", "audit", "data", "g5_ratings.json")


def find_folder():
    if len(sys.argv) > 1:
        return sys.argv[1]
    for base in (ROOT, os.path.normpath(os.path.join(ROOT, "..", "..", ".."))):
        d = os.path.join(base, "data", "bank-import", "difficulty")
        if os.path.isdir(d):
            return d
    raise SystemExit("no ratings folder found: pass it as the first argument")


def load(folder, pattern):
    out = {}
    for path in sorted(glob.glob(os.path.join(folder, pattern))):
        with io.open(path, encoding="utf-8") as f:
            for row in json.load(f):
                out[row["id"]] = row
    return out


def main():
    folder = find_folder()
    a, b = load(folder, "g5-out-*-A.json"), load(folder, "g5-out-*-B.json")
    tie = load(folder, "g5-tie-out-*.json")
    out = {}
    for qid in sorted(set(a) & set(b)):
        ra, rb = a[qid], b[qid]
        out[qid] = [ra["steps"], bool(ra["trap"]), bool(ra["insight"]), ra["level"],
                    rb["steps"], bool(rb["trap"]), bool(rb["insight"]), rb["level"],
                    tie[qid]["level"] if qid in tie else ""]
    with io.open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n")
        items = sorted(out.items())
        for i, (qid, row) in enumerate(items):
            f.write(json.dumps(qid) + ": " + json.dumps(row) + ("," if i < len(items) - 1 else "") + "\n")
        f.write("}\n")
    print("%d questions rated twice (%d with a third rating) -> %s" % (len(out), len(tie), os.path.relpath(OUT, ROOT)))


if __name__ == "__main__":
    main()
