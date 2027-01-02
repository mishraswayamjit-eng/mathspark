"""Build the Daily Challenge plan for Grades 3, 4 and 5 from the question bank.

    python -X utf8 scripts/daily/build.py            # write src/data/dailyChallenge/plan.json
    python -X utf8 scripts/daily/build.py --check    # rebuild in memory; exit 1 if the file differs
    python -X utf8 scripts/daily/build.py --stats    # also print the topic, difficulty and repeat spread

The plan holds question IDS only: for each grade, 366 days (day 1 = 1 January;
day 366 is played only in a leap year), each a list of PRIMARY question ids
followed by RESERVE ids. The app reads every question's text, options, answer,
hints and steps from the database at serve time and marks the answers against
the database's key (src/lib/dailyPlan.ts, src/lib/dailyBank.ts). A primary that
cannot be served (retired, switched off, gone) is replaced by the next reserve.

Which bank questions may be picked (data/bank/gradeN/*.json, the rows
scripts/bank/sync.mjs loads):
  - not written by a model (`ai_generated`) and not a textbook import (`ipm_textbook`):
    the Daily Challenge does not depend on their serve switches;
  - not from a real past paper (sources starting with a past-paper prefix, or ids
    PYQ_* / EXT_G<n>_FP_*): those stay reserved for the past-paper sittings;
  - filed under one of the grade's exam topics (the `node`), not an extra-practice
    topic (`extra: true` in src/data/topicTree.ts). Grade 3 is different: most of its
    bank has no node, so each question is given a topic family from its node, the
    stem in its id (VAR_G3_vary_<stem>_V..) or its label ("Grade 3 - Money ..."),
    see GRADE3_FAMILIES; a question no family takes is left out;
  - question text, four non-empty and different options, and a key A-D;
  - a question that talks about a figure, diagram, table or graph only when the app
    holds that figure (src/data/questionFigures/figures.json or questionDiagrams.ts);
  - a real worked solution: at least one step that is more than "The answer is C."
    (the audit's rule, scripts/audit/content_integrity.py real_steps), with the fix
    overlay (src/data/questionFixes/fixes.json) laid on top as the app serves it;
  - not held back (src/data/heldBackQuestions.json: notes that contradict the key, or
    two options the same; src/lib/heldBack.ts).

How a day is put together (deterministic: the same bank gives the same file):
  - five different topics (families, for Grade 3) a day, chosen by a smooth weighted rotation (weight = the
    square root of the topic's eligible questions, so big topics come more often but
    small ones are not drowned out, and no topic comes twice in a day);
  - difficulty Easy, Medium, Medium, Medium, Hard (the nearest level when a topic has
    none), shown easiest first;
  - within a topic and level, questions come round in a fixed shuffled order, and a
    question seen in the last 21 days is skipped when another one is available;
  - three reserves a day, from three more topics.
"""
import argparse
import glob
import hashlib
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "audit"))
from content_integrity import real_steps  # noqa: E402  (one rule for "a real worked step")

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = os.path.join(ROOT, "src", "data", "dailyChallenge", "plan.json")

GRADES = [3, 4, 5]
DAYS = 366
PRIMARY = 5
RESERVE = 3
PRIMARY_LEVELS = ["Easy", "Medium", "Medium", "Medium", "Hard"]
RESERVE_LEVELS = ["Medium", "Medium", "Easy"]
NEAREST = {
    "Easy": ["Easy", "Medium", "Hard"],
    "Medium": ["Medium", "Easy", "Hard"],
    "Hard": ["Hard", "Medium", "Easy"],
}
LEVEL_RANK = {"Easy": 0, "Medium": 1, "Hard": 2}
RECENT_DAYS = 21

# Kept in step with src/lib/mockTest.ts (PAST_PAPER_SOURCE_PREFIXES, mockSourceWhere);
# the guard test src/lib/__tests__/dailyChallengeIntegrity.test.ts checks the file
# against the TypeScript rules themselves.
EXCLUDED_SOURCES = {"ai_generated", "ipm_textbook"}
PAST_PAPER_PREFIXES = ("g3_mega_final_", "previous_year_", "g4_mse_final_", "g5_final_",
                       "g6_final_", "mega_final_", "official_ipm_")
PAST_PAPER_ID = re.compile(r"^(PYQ_|EXT_G\d_FP_)")
FIGURE_WORDS = re.compile(
    r"\b(figure|diagram|shown|picture|graph|shaded|table|given below|adjoining|pictograph|bar chart|grid below)\b",
    re.I,
)


# Grade 3: topic families for the spread only (never shown). The first family whose
# words appear in the question's node, id stem or label takes it.
GRADE3_FAMILIES = [
    ("fractions", ["fraction"]),
    ("factors", ["multiply", "factor", "hcf", "lcm", "divisib", "division", "square"]),
    ("money", ["money", "exchange"]),
    ("measurement", ["measurement", "weight", "capacity", "calendar", "time"]),
    ("geometry", ["angle", "geometry", "perimeter", "area", "shape"]),
    ("operations", ["bodmas", "addition", "subtraction", "carry"]),
    ("reasoning", ["age", "algebra", "equation", "ratio", "proportion", "logic", "balance",
                   "venn", "crypt", "legs"]),
    ("numbers", ["number", "counting", "place value", "roman", "digit", "pattern", "sequence"]),
]
VARIANT_STEM = re.compile(r"^VAR_G\d_vary_([a-z_]+?)_V\d+$")
LABEL_PREFIX = re.compile(r"^Grade\s*\d+\s*[^A-Za-z0-9]+\s*")


def grade3_family(q):
    node = q.get("node")
    stem = VARIANT_STEM.match(q["id"])
    label = LABEL_PREFIX.sub("", str(q.get("subTopic") or ""))
    text = " ".join([node if isinstance(node, str) else "", stem.group(1).replace("_", " ") if stem else "", label]).lower()
    for family, words in GRADE3_FAMILIES:
        if any(w in text for w in words):
            return family
    return None


def topic_of(q, grade, extras):
    """The topic a question counts under for the spread, or None when it has none."""
    node = q.get("node")
    if grade == 3:
        if node is not None and (not isinstance(node, str) or not node.startswith("gr3_")):
            return None
        return grade3_family(q)
    if not isinstance(node, str) or not node.startswith(f"gr{grade}_") or node in extras:
        return None
    return node


def key(*parts):
    """A fixed pseudo-random sort key (the same on every machine and Python version)."""
    return hashlib.sha256("|".join(str(p) for p in parts).encode("utf-8")).hexdigest()


def extra_nodes():
    text = open(os.path.join(ROOT, "src", "data", "topicTree.ts"), encoding="utf-8").read()
    return set(re.findall(r"id:\s*'([a-z0-9_]+)'[^\n]*extra:\s*true", text))


def figure_ids():
    with open(os.path.join(ROOT, "src", "data", "questionFigures", "figures.json"), encoding="utf-8") as f:
        ids = set(json.load(f).keys())
    diagrams = open(os.path.join(ROOT, "src", "data", "questionDiagrams.ts"), encoding="utf-8").read()
    ids.update(re.findall(r"^\s*['\"]([A-Za-z0-9_\-]+)['\"]\s*:", diagrams, re.M))
    return ids


def fixes():
    with open(os.path.join(ROOT, "src", "data", "questionFixes", "fixes.json"), encoding="utf-8") as f:
        return json.load(f)


def held_back_ids():
    with open(os.path.join(ROOT, "src", "data", "heldBackQuestions.json"), encoding="utf-8") as f:
        return set(json.load(f)["questions"].keys())


def served_steps(q, fix_rows):
    """The steps a child is shown: the fix overlay's when it has them, else the bank's."""
    fx = fix_rows.get(q["id"]) or {}
    return fx["steps"] if isinstance(fx.get("steps"), list) else q.get("stepByStep")


def option_texts(q):
    opts = q.get("options")
    if not isinstance(opts, list):
        return []
    return [str(o.get("text", "") if isinstance(o, dict) else "").strip() for o in opts]


def why_not(q, grade, extras, figures, fix_rows=None, held=frozenset()):
    """None when the question may be picked, else the reason it may not."""
    source = str(q.get("source") or "")
    if source in EXCLUDED_SOURCES:
        return "model-written or textbook import"
    if source.startswith(PAST_PAPER_PREFIXES) or PAST_PAPER_ID.match(q["id"]):
        return "past paper"
    node = q.get("node")
    if isinstance(node, str) and node in extras:
        return "extra-practice topic"
    if topic_of(q, grade, extras) is None:
        return "no topic of this grade"
    opts = option_texts(q)
    if len(opts) != 4 or any(o == "" for o in opts):
        return "fewer than four options"
    if len(set(opts)) != 4:
        return "two options the same"
    if q.get("correctAnswer") not in ("A", "B", "C", "D"):
        return "no key"
    if not str(q.get("questionText") or "").strip():
        return "no question text"
    if FIGURE_WORDS.search(q["questionText"]) and q["id"] not in figures:
        return "needs a figure the app does not hold"
    if q.get("difficulty") not in LEVEL_RANK:
        return "no difficulty"
    if q["id"] in held:
        return "held back"
    if not real_steps(served_steps(q, fix_rows or {})):
        return "no worked solution"
    return None


def load_grade(grade, extras, figures, fix_rows, held):
    eligible, skipped = [], {}
    for path in sorted(glob.glob(os.path.join(ROOT, "data", "bank", f"grade{grade}", "*.json"))):
        with open(path, encoding="utf-8-sig") as f:
            for q in json.load(f):
                reason = why_not(q, grade, extras, figures, fix_rows, held)
                if reason is None:
                    eligible.append(q)
                else:
                    skipped[reason] = skipped.get(reason, 0) + 1
    return eligible, skipped


class Bucket:
    """The questions of one topic at one level, coming round in a fixed shuffled order."""

    def __init__(self, grade, node, level, ids):
        self.grade, self.node, self.level = grade, node, level
        self.ids = sorted(ids)
        self.cycle = 0
        self.order = self._shuffle()
        self.pos = 0

    def _shuffle(self):
        return sorted(self.ids, key=lambda i: key(self.grade, self.node, self.level, self.cycle, i))

    def take(self, last_seen, day):
        """The next question not seen in the last RECENT_DAYS days, or None if every one was."""
        for _ in range(2):
            for j in range(self.pos, len(self.order)):
                qid = self.order[j]
                if day - last_seen.get(qid, -10_000) > RECENT_DAYS:
                    self.order[self.pos], self.order[j] = self.order[j], self.order[self.pos]
                    self.pos += 1
                    return qid
            # Start the next round of this bucket and look once more.
            self.cycle += 1
            self.order = self._shuffle()
            self.pos = 0
        return None

    def take_any(self):
        if self.pos >= len(self.order):
            self.cycle += 1
            self.order = self._shuffle()
            self.pos = 0
        qid = self.order[self.pos]
        self.pos += 1
        return qid


def build_grade(grade, eligible, extras):
    by_node = {}
    level_of = {}
    node_of = {}
    for q in eligible:
        topic = topic_of(q, grade, extras)
        by_node.setdefault(topic, {}).setdefault(q["difficulty"], []).append(q["id"])
        level_of[q["id"]] = q["difficulty"]
        node_of[q["id"]] = topic
    nodes = sorted(by_node)
    if len(nodes) < PRIMARY:
        raise SystemExit(f"Grade {grade}: only {len(nodes)} topics, need {PRIMARY}")
    buckets = {(n, lv): Bucket(grade, n, lv, ids) for n in nodes for lv, ids in by_node[n].items()}
    weight = {n: math.sqrt(sum(len(v) for v in by_node[n].values())) for n in nodes}
    total = sum(weight.values())
    # Two rotations: one for the primaries, one for the reserves. With one, a grade with
    # about eight topics would give the same five topics every primary slot.
    credits = ({n: 0.0 for n in nodes}, {n: 0.0 for n in nodes})
    tie = {n: key(grade, "tie", n) for n in nodes}

    last_seen = {}
    days = []
    for day in range(1, DAYS + 1):
        used_nodes = set()
        picks = []
        for slot, level in enumerate(PRIMARY_LEVELS + RESERVE_LEVELS):
            credit = credits[0] if slot < PRIMARY else credits[1]
            for n in nodes:
                credit[n] += weight[n]
            free = [n for n in nodes if n not in used_nodes] or nodes  # reserves may repeat a topic if they must
            node = max(free, key=lambda n: (credit[n], tie[n]))
            credit[node] -= total
            used_nodes.add(node)
            qid = None
            for lv in NEAREST[level]:
                b = buckets.get((node, lv))
                if b is not None:
                    qid = b.take(last_seen, day)
                    if qid is not None:
                        break
            if qid is None:
                for lv in NEAREST[level]:
                    b = buckets.get((node, lv))
                    if b is not None:
                        qid = b.take_any()
                        break
            if qid in picks:  # only possible for a reserve that repeats a topic
                qid = next((b.take_any() for lv in NEAREST[level] for b in [buckets.get((node, lv))] if b), qid)
                if qid in picks:
                    continue
            picks.append(qid)
            last_seen[qid] = day
        primary = sorted(picks[:PRIMARY], key=lambda i: LEVEL_RANK[level_of[i]])  # stable: easiest first
        days.append(primary + picks[PRIMARY:])
    return days, level_of, node_of


def render(plan):
    """JSON with one day per line, so a rebuild's diff is readable."""
    lines = ["{"]
    lines.append('  "about": ' + json.dumps(plan["about"], ensure_ascii=False) + ",")
    lines.append(f'  "primaryPerDay": {plan["primaryPerDay"]},')
    lines.append(f'  "reservePerDay": {plan["reservePerDay"]},')
    lines.append('  "grades": {')
    grade_keys = list(plan["grades"])
    for gi, g in enumerate(grade_keys):
        lines.append(f'    "{g}": [')
        days = plan["grades"][g]
        for di, day in enumerate(days):
            lines.append("      " + json.dumps(day) + ("," if di < len(days) - 1 else ""))
        lines.append("    ]" + ("," if gi < len(grade_keys) - 1 else ""))
    lines.append("  }")
    lines.append("}")
    return "\n".join(lines) + "\n"


def stats(grade, days, level_of, node_of, eligible_count, skipped):
    from collections import Counter
    prim = [qid for d in days for qid in d[:PRIMARY]]
    print(f"Grade {grade}: {eligible_count} questions may be picked; left out: "
          + ", ".join(f"{r} {n}" for r, n in sorted(skipped.items(), key=lambda x: -x[1])))
    print(f"  primary slots {len(prim)}, different questions {len(set(prim))}, "
          f"with reserves {len(set(q for d in days for q in d))}")
    lv = Counter(level_of[q] for q in prim)
    print("  levels: " + ", ".join(f"{k} {lv[k]}" for k in ("Easy", "Medium", "Hard")))
    nc = Counter(node_of[q] for q in prim)
    print("  topics: " + ", ".join(f"{k} {v}" for k, v in sorted(nc.items(), key=lambda x: -x[1])))
    seen, gaps = {}, []
    for i, d in enumerate(days):
        for q in d[:PRIMARY]:
            if q in seen:
                gaps.append(i - seen[q])
            seen[q] = i
    if gaps:
        short = sum(1 for x in gaps if x <= RECENT_DAYS)
        print(f"  repeats of a question within the year: {len(gaps)}, shortest gap {min(gaps)} days, "
              f"{short} inside the {RECENT_DAYS}-day gap")


def build():
    extras = extra_nodes()
    figures = figure_ids()
    fix_rows = fixes()
    held = held_back_ids()
    plan = {
        "about": "Built by scripts/daily/build.py from data/bank. Question ids only: the text, options, "
                 "answer, hints and steps are read from the database when the challenge is served and marked. "
                 "Each day: the primary ids, then the reserves. Day 1 is 1 January; day 366 only in a leap year. "
                 "Do not edit by hand.",
        "primaryPerDay": PRIMARY,
        "reservePerDay": RESERVE,
        "grades": {},
    }
    details = {}
    for g in GRADES:
        eligible, skipped = load_grade(g, extras, figures, fix_rows, held)
        days, level_of, node_of = build_grade(g, eligible, extras)
        plan["grades"][str(g)] = days
        details[g] = (days, level_of, node_of, len(eligible), skipped)
    return plan, details


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--stats", action="store_true")
    args = ap.parse_args()

    plan, details = build()
    text = render(plan)
    if args.stats or args.check:
        for g in GRADES:
            stats(g, *details[g])
    if args.check:
        current = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        if current != text:
            print("src/data/dailyChallenge/plan.json is out of date: run python -X utf8 scripts/daily/build.py")
            return 1
        print("src/data/dailyChallenge/plan.json is up to date")
        return 0
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    print(f"wrote {os.path.relpath(OUT, ROOT)}")
    if not args.stats:
        for g in GRADES:
            stats(g, *details[g])
    return 0


if __name__ == "__main__":
    sys.exit(main())
