"""Can Grade 5 practice serve a question that is not in data/bank/grade5? Reads files only.

    python -X utf8 scripts/audit/g5_serving_sync.py [<database export json>]

The production database is never read. What it can hold beyond the bank is worked out from:
  1. git history: every Grade 5 row ever removed from data/bank/grade5/*.json and not in the bank
     now. scripts/bank/sync.mjs never deletes a row and retires database-only rows only when
     BANK_RETIRE_MISSING=on, so each of these is still live in production unless that switch was on
     for some deploy. A removed row keeps the topic node it had at its last sync.
  2. an export of the database-only Grade 5 questions (the admin bank-export, for example
     data/bank-import/bank-export-grade5-2026-11-16.json in the main checkout, kept out of git):
     the rows that were in the database and never in the bank. With left-out.json beside it, the
     reason each was kept out is shown.
For each such row: would practice serve it? The usable filter (text, key and four options:
USABLE_QUESTION_FILTER in src/lib/db.ts), the source switches (ai_generated behind
AI_QUESTIONS_SERVE, ipm_textbook behind AI_TEXTBOOK_SERVE: aiSourceFilter), and the topics its
sub-topic label reaches when it has no node (matchesSubTopicKey, as pickOnLadder does in
src/lib/adaptive.ts). Questions created later in the database (the admin generate routes write
straight to it) cannot be seen from files.
"""
import collections
import io
import json
import os
import re
import subprocess
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.append(os.path.join(ROOT, "scripts", "bank"))
import bank  # noqa: E402

GATED = {"ai_generated": "AI_QUESTIONS_SERVE", "ipm_textbook": "AI_TEXTBOOK_SERVE"}
REAL_EXAM = re.compile(r"^(g\d_final_|g\d_mse_final_|g\d_mega_final_|mega_final_|previous_year_)\d{4}$")


def usable(q):
    opts = q.get("options") or []
    return (bool((q.get("questionText") or "").strip()) and q.get("correctAnswer") in ("A", "B", "C", "D")
            and len(opts) == 4 and all((o.get("text") or "").strip() for o in opts))


def removed_rows(current):
    out = subprocess.run(["git", "log", "-p", "--format=@@C %h %ad", "--date=short", "--", "data/bank/grade5"],
                         cwd=ROOT, capture_output=True, check=True).stdout.decode("utf-8", "replace")
    gone, commit = {}, None
    for line in out.splitlines():
        if line.startswith("@@C "):
            commit = " ".join(line.split()[1:3])
        elif line.startswith('-{"id"'):
            try:
                q = json.loads(line[1:].rstrip(","))
            except ValueError:
                continue
            if q["id"] not in current and q["id"] not in gone:
                gone[q["id"]] = (commit, q)
    return gone


def reach(q, nodes):
    if q.get("node"):
        return [q["node"]]
    return [n["id"] for n in nodes if n.get("key") and bank.matches(q.get("subTopic") or "", n["key"])]


def describe(title, rows, nodes, why=None):
    print("\n%s: %d" % (title, len(rows)))
    if not rows:
        return
    kinds = collections.Counter()
    for q in rows:
        s = q.get("source") or ""
        kinds[("served only with %s on" % GATED[s]) if s in GATED else "served with the default switches"] += 1
    print("   by source: " + ", ".join("%s %d" % kv for kv in collections.Counter(q.get("source") for q in rows).most_common()))
    print("   usable (text, key, four options): %d; unusable, never served: %d" % (
        sum(1 for q in rows if usable(q)), sum(1 for q in rows if not usable(q))))
    live = [q for q in rows if usable(q)]
    print("   usable, by switch: " + ", ".join("%s %d" % kv for kv in collections.Counter(
        ("needs %s" % GATED[q.get("source")]) if q.get("source") in GATED else "always served" for q in live).most_common()))
    always = [q for q in live if q.get("source") not in GATED]
    if always:
        print("   usable and always served (%d), with the topics practice would file them under:" % len(always))
        for q in always[:40]:
            print("     %-22s %-18s %-6s %s | %s" % (q["id"][:22], q.get("source"), q.get("difficulty"),
                                                  ",".join(t[4:] for t in reach(q, nodes)) or "-", (q.get("questionText") or "")[:70]))
        real = [q for q in always if REAL_EXAM.match(q.get("source") or "")]
        if real:
            print("   of these, %d carry a past-paper source and would sit in the ladder's Exam step" % len(real))
    if why:
        print("   why they were kept out of the bank: " + ", ".join("%s %d" % kv for kv in collections.Counter(
            why.get(q["id"], "rejected at triage (duplicate, empty option or fragment)") for q in rows).most_common()))
    topics = collections.Counter(t for q in live for t in reach(q, nodes))
    print("   usable rows by the topic they reach: " + ", ".join("%s %d" % (t[4:], n) for t, n in topics.most_common()))


def main():
    current = set(q["id"] for q in bank.load_bank())
    nodes = bank.tree_nodes(5)
    g5 = bank.load_bank(5)
    print("GRADE 5 SERVING CHECK")
    print("   bank: %d Grade 5 questions, all with topicId grade5 and a node: %s" % (
        len(g5), all(q.get("topicId") == "grade5" and q.get("node") for q in g5)))
    other = [q for q in bank.load_bank() if q.get("topicId") == "grade5" and bank.grade_of(q.get("topicId")) != 5]
    print("   rows outside data/bank/grade5 with topicId grade5: %d" % len(other))

    gone = removed_rows(current)
    describe("Removed from data/bank/grade5 in git history, not in the bank now (still live unless retired)",
             [q for _, q in gone.values()], nodes)
    print("   removed in: " + ", ".join("%s %d" % kv for kv in collections.Counter(c for c, _ in gone.values()).most_common()))

    if len(sys.argv) > 1:
        path = sys.argv[1]
        with io.open(path, encoding="utf-8") as f:
            export = json.load(f)
        rows = export["questions"] if isinstance(export, dict) else export
        why = {}
        left = os.path.join(os.path.dirname(path), "left-out.json")
        if os.path.exists(left):
            with io.open(left, encoding="utf-8") as f:
                why = {r["id"]: "failed the independent check: " + r["why"] for r in json.load(f)}
        lingering = [q for q in rows if q["id"] not in current and q["id"] not in gone]
        describe("Database-only at export (%s), never brought into the bank" % (export.get("exportedAt", "?") if isinstance(export, dict) else "?"),
                 lingering, nodes, why)


if __name__ == "__main__":
    main()
