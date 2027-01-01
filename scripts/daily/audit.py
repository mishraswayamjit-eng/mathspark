"""Compare a stored Daily Challenge file with the question bank.

    python -X utf8 scripts/daily/audit.py                          # data/daily-challenges.json
    python -X utf8 scripts/daily/audit.py --file <path>            # any copy, e.g. an old one:
        git show 31705fc:data/daily-challenges.json > old.json
        python -X utf8 scripts/daily/audit.py --file old.json

For every grade in the file, each stored question (matched to the bank by its
`sourceId`) is put in one bucket:
  - same:        in that grade's bank, with the same key, stem and options;
  - key differs: in that grade's bank, but the stored answer key is not the bank's;
  - text differs: same key, but the stem or the options are not the bank's;
  - other grade: not in that grade's bank, but in another grade's (and how many of
                 those carry a key that differs from that other bank);
  - no bank:     in no bank at all.
It also counts the days with at least one question that is not "same".
Reads files only; never opens a database. Exit code 0 always (a report).
"""
import argparse
import glob
import json
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))


def load_bank():
    """{grade: {id: question}} from data/bank/gradeN/*.json."""
    out = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "data", "bank", "grade*", "*.json"))):
        grade = int(os.path.basename(os.path.dirname(path))[5:])
        with open(path, encoding="utf-8-sig") as f:
            for q in json.load(f):
                out.setdefault(grade, {})[q["id"]] = q
    return out


def opt_texts(options):
    return [(o.get("text") if isinstance(o, dict) else o) or "" for o in (options or [])]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default=os.path.join(ROOT, "data", "daily-challenges.json"))
    args = ap.parse_args()

    with open(args.file, encoding="utf-8-sig") as f:
        data = json.load(f)
    bank = load_bank()
    everywhere = {}
    for g, qs in bank.items():
        for qid in qs:
            everywhere.setdefault(qid, g)

    challenges = data.get("challenges", {})
    print(f"file: {args.file}")
    print("grade | days | items | same | key differs | text differs | other grade | no bank | days with a bad item")
    for grade_key in sorted(challenges, key=lambda k: int(k)):
        grade = int(grade_key)
        own = bank.get(grade, {})
        counts = {"same": 0, "key": 0, "text": 0, "other": 0, "none": 0}
        bad_days = 0
        items = 0
        examples = {"key": [], "none": []}
        other_grades = {}
        other_key = 0
        for ch in challenges[grade_key]:
            day_bad = False
            for q in ch.get("questions", []):
                items += 1
                sid = q.get("sourceId") or ""
                b = own.get(sid)
                if b is None:
                    bucket = "other" if sid in everywhere else "none"
                    if bucket == "other":
                        elsewhere = bank[everywhere[sid]][sid]
                        other_grades[everywhere[sid]] = other_grades.get(everywhere[sid], 0) + 1
                        if q.get("correctAnswer") != elsewhere.get("correctAnswer"):
                            other_key += 1
                elif q.get("correctAnswer") != b.get("correctAnswer"):
                    bucket = "key"
                elif q.get("questionText") != b.get("questionText") or opt_texts(q.get("options")) != opt_texts(b.get("options")):
                    bucket = "text"
                else:
                    bucket = "same"
                counts[bucket] += 1
                if bucket != "same":
                    day_bad = True
                if bucket in examples and len(examples[bucket]) < 3 and sid not in examples[bucket]:
                    examples[bucket].append(sid)
            if day_bad:
                bad_days += 1
        print(f"{grade:>5} | {len(challenges[grade_key]):>4} | {items:>5} | {counts['same']:>4} | {counts['key']:>11} | "
              f"{counts['text']:>12} | {counts['other']:>11} | {counts['none']:>7} | {bad_days}")
        if other_grades:
            where = ", ".join(f"Grade {g}: {n}" for g, n in sorted(other_grades.items()))
            print(f"        other grade ({where}); of those, key differs from that bank: {other_key}")
        if examples["key"]:
            print(f"        key differs, e.g. {', '.join(examples['key'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
