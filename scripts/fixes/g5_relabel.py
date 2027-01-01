"""Apply the Grade 5 difficulty labels that the level check marks as clear (rule U1). Reversible.

    python -X utf8 scripts/fixes/g5_relabel.py            # report only
    python -X utf8 scripts/fixes/g5_relabel.py --write    # change the labels in data/bank
    python -X utf8 scripts/fixes/g5_relabel.py --undo --write

Reads design/g5-level/relabel.json (written by scripts/audit/g5_level_check.py --write) and takes
only the entries with "apply": true, which are rule U1: labelled Easy, but both independent raters
counted three or more steps, or both saw a trap, or both saw an insight; the rating brief's Easy
allows none of these, so the label becomes Medium. Only `difficulty` changes: never the question,
options, answer, hints or steps. The change is kept in scripts/fixes/g5_level_relabel.json
({ id: [old label, new label, rule] }) so --undo puts the old labels back.
scripts/fixes/g5_difficulty.json (the Nov 2026 settled labels) is left as the record it is.
"""
import io
import json
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.append(os.path.join(ROOT, "scripts", "bank"))
import bank  # noqa: E402

LIST = os.path.join(ROOT, "design", "g5-level", "relabel.json")
RECORD = os.path.join(ROOT, "scripts", "fixes", "g5_level_relabel.json")


def main():
    write, undo = "--write" in sys.argv, "--undo" in sys.argv
    questions = bank.load_bank()
    by = {q["id"]: q for q in questions}
    if undo:
        with io.open(RECORD, encoding="utf-8") as f:
            record = json.load(f)
        for qid, (old, new, _rule) in record.items():
            if by[qid]["difficulty"] != new:
                raise SystemExit("%s is %s, not %s: not undone" % (qid, by[qid]["difficulty"], new))
            by[qid]["difficulty"] = old
        print("undo: %d labels back%s" % (len(record), "" if write else " (report only; use --write)"))
        if write:
            bank.save_bank(questions)
            os.remove(RECORD)
        return
    if os.path.exists(RECORD):
        raise SystemExit("already applied (%s); undo first" % os.path.relpath(RECORD, ROOT))
    with io.open(LIST, encoding="utf-8") as f:
        entries = [e for e in json.load(f)["questions"] if e.get("apply")]
    record = {}
    for e in entries:
        q = by.get(e["id"])
        if q is None or q["difficulty"] != e["difficulty"]:
            print("   skipped %s: not in the bank with label %s" % (e["id"], e["difficulty"]))
            continue
        record[e["id"]] = [q["difficulty"], e["to"], e["rule"]]
        q["difficulty"] = e["to"]
        print("   %-36s %s -> %s  %s" % (e["id"], record[e["id"]][0], e["to"], e["question"][:60]))
    print("%d labels change%s" % (len(record), "" if write else " (report only; use --write)"))
    if write and record:
        bank.save_bank(questions)
        with io.open(RECORD, "w", encoding="utf-8", newline="\n") as f:
            json.dump(dict(sorted(record.items())), f, ensure_ascii=False, indent=1)
            f.write("\n")


if __name__ == "__main__":
    main()
