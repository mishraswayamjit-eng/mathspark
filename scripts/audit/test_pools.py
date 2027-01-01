"""Do the tests draw the questions their labels promise? Reads data files only; changes nothing.

    python -X utf8 scripts/audit/test_pools.py [grade]

For one grade (default 5) it reports:
  1. the real past papers held for that grade, year by year;
  2. the share of each topic in those real papers, beside the share the mock-test
     blueprint gives it: the grade's paper shape in src/data/mockPaperShape.ts where
     there is one (Grades 4 and 5; audited by default, the hand-set blueprint with
     MOCK_AUDITED_WEIGHTS=off), else examWeight in src/data/topicTree.ts;
  3. for the 15-question quick test and the 40-question mock, how many questions each
     topic gets and whether the questions a test may draw (no past papers, no
     ai_generated or ipm_textbook with the default switches) can fill each one at the
     difficulty asked for. Shape grades: the count shown is the rounded average (a
     test rounds each topic up or down at random) and the Easy/Medium/Hard mix is
     DIFFICULTY_MIX in src/lib/mockTest.ts.
The blueprint arithmetic mirrors buildGradeSlots / spreadDifficulty in src/lib/mockTest.ts
(without the per-topic supply check the generator adds).
"""
import collections
import os
import re
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.append(os.path.join(ROOT, "scripts", "bank"))
import bank  # noqa: E402  (scripts/bank/bank.py: the question bank, data/bank/)

GRADE = int(sys.argv[1]) if len(sys.argv) > 1 else 5
CONFIG = {"quick": (15, 4, 6, 5), "ipm": (40, 9, 19, 12)}
PAST = re.compile(r"^(g\d_final_|g\d_mse_final_|g\d_mega_final_|mega_final_|previous_year_)(\d{4})$")
# Every past-paper source prefix (PAST_PAPER_SOURCE_PREFIXES in src/lib/mockTest.ts): never on a generated test.
PAST_PREFIX = re.compile(r"^(g3_mega_final_|previous_year_|g4_mse_final_|g5_final_|g6_final_|mega_final_|official_ipm_)")
# Switched off for generated tests by default (mockExcludedSources in src/lib/mockTest.ts).
EXCLUDED_BY_DEFAULT = ("ai_generated", "ipm_textbook")
SHAPE_FILE = os.path.join(ROOT, "src", "data", "mockPaperShape.ts")
MOCK_FILE = os.path.join(ROOT, "src", "lib", "mockTest.ts")


load_seed = bank.load_bank
matches = bank.matches  # same rule as matchesSubTopicKey: the key must start a word


EXTRA_NODE = re.compile(r"\{\s*id:\s*'([^']+)'[^}\n]*\bextra:\s*true")


def extra_node_ids():
    """Ids of the extra-practice topics (`extra: true` in src/data/topicTree.ts)."""
    with open(bank.TREE, encoding="utf-8") as f:
        return set(EXTRA_NODE.findall(f.read()))


def tree_nodes(grade):
    """The grade's topics that can be on a test: without the past-papers node and without
    the extra-practice topics (neither is in the mock blueprint, as in buildGradeBlueprint)."""
    extra = extra_node_ids()
    return [n for n in bank.tree_nodes(grade) if not n["id"].endswith("_ipm") and n["id"] not in extra]


def audited_on():
    v = (os.environ.get("MOCK_AUDITED_WEIGHTS") or "").strip().lower()
    return v not in ("off", "false", "0", "no")


def paper_shape(grade):
    """The grade's rows from src/data/mockPaperShape.ts as [(node id, weight)], or None."""
    with open(SHAPE_FILE, encoding="utf-8") as f:
        text = f.read()
    name = "AUDITED_SHAPE" if audited_on() else "BLUEPRINT_SHAPE"
    block = text[text.index("const %s" % name):]
    block = block[:block.index("\n};")]
    m = re.search(r"\n\s*%d: \[(.*?)\]" % grade, block, re.S)
    if not m:
        return None
    return [(n, float(w)) for n, w in re.findall(r"node: '([^']+)', weight: ([\d.]+)", m.group(1))]


def difficulty_mix(grade):
    """(easy share, hard share) from DIFFICULTY_MIX in src/lib/mockTest.ts, or None."""
    with open(MOCK_FILE, encoding="utf-8") as f:
        text = f.read()
    block = text[text.index("const DIFFICULTY_MIX"):]
    block = block[:block.index("};")]
    m = re.search(r"\b%d: \{ easy: ([\d.]+), hard: ([\d.]+) \}" % grade, block)
    return (float(m.group(1)), float(m.group(2))) if m else None


def mock_eligible(q):
    src = str(q.get("source"))
    return not PAST_PREFIX.match(src) and src not in EXCLUDED_BY_DEFAULT


def js_round(x):
    return int(x + 0.5)


def blueprint(nodes, total, easy, medium, hard):
    floor = 1 if total >= len(nodes) else 0
    if any("shape_w" in n for n in nodes):
        # Paper shape: the average count (weight share x total), rounded to add up.
        live = [n for n in nodes if n.get("shape_w", 0) > 0]
        wsum = sum(n["shape_w"] for n in live)
        raw = [{"n": n, "exact": n["shape_w"] * total / wsum} for n in live]
        for r in raw:
            r["c"] = int(r["exact"])
        left = total - sum(r["c"] for r in raw)
        for r in sorted(raw, key=lambda r: -(r["exact"] - r["c"]))[:left]:
            r["c"] += 1
    else:
        raw = [{"n": n, "c": max(floor, js_round(n["w"] * total))} for n in nodes]
    s = sum(r["c"] for r in raw)
    while s > total:
        big = sorted([r for r in raw if r["c"] > floor], key=lambda r: -r["c"])
        if not big:
            break
        big[0]["c"] -= 1
        s -= 1
    while s < total:
        raw.sort(key=lambda r: -r["n"]["w"])
        raw[0]["c"] += 1
        s += 1
    left = {"Easy": easy, "Medium": medium, "Hard": hard}
    slots = []
    for r in raw:
        if r["c"] <= 0:
            continue
        want = collections.Counter()
        for _ in range(r["c"]):
            pick = "Medium"
            for d in ("Easy", "Medium", "Hard"):
                if left[d] > left[pick]:
                    pick = d
            if left[pick] > 0:
                left[pick] -= 1
                want[pick] += 1
            else:
                want["Medium"] += 1
        slots.append((r["n"], r["c"], want))
    return slots


def main():
    seed = load_seed()
    nodes = tree_nodes(GRADE)
    shape = paper_shape(GRADE)
    if shape:
        weights = dict(shape)
        wsum = sum(weights.values())
        for n in nodes:
            n["shape_w"] = weights.get(n["id"], 0.0)
            n["w"] = n["shape_w"] / wsum  # the share the tests give it
    db_ids = sorted(set(n["db"] for n in nodes))
    pool = [q for q in seed if q.get("topicId") in db_ids and mock_eligible(q)]
    print("GRADE %d: %d topics in the tree, %d questions a generated test may draw (%s)" % (GRADE, len(nodes), len(pool), ", ".join(db_ids)))
    if shape:
        print("   topic weights: %s paper shape (src/data/mockPaperShape.ts)" % ("audited" if audited_on() else "hand-set blueprint"))

    papers = collections.defaultdict(list)
    for q in seed:
        m = PAST.match(str(q.get("source")))
        if m and q.get("topicId") in db_ids + ["grade%d" % GRADE]:
            papers[q["source"]].append(q)
    print("\n1. REAL PAST PAPERS HELD")
    real = []
    for src in sorted(papers, key=lambda s: s[-4:]):
        rows = papers[src]
        d = collections.Counter(r["difficulty"] for r in rows)
        print("   %-22s %2d questions   easy/medium/hard %d/%d/%d" % (src, len(rows), d["Easy"], d["Medium"], d["Hard"]))
        real.extend(rows)
    if not papers:
        print("   none")

    print("\n2. TOPIC SHARE: REAL PAPERS vs MOCK BLUEPRINT (a real question may match no topic or several)")
    unmatched = 0
    share = collections.Counter()
    for q in real:
        hit = [n for n in nodes if n["db"] == q.get("topicId") and matches(q.get("subTopic"), n["key"])]
        if not hit:
            unmatched += 1
        for n in hit:
            share[n["id"]] += 1.0 / len(hit)
    total_real = max(1.0, sum(share.values()))
    print("   %-34s %-16s %8s %10s %8s" % ("topic", "key", "real %", "blueprint %", "gap"))
    for n in sorted(nodes, key=lambda n: -share[n["id"]]):
        r = 100.0 * share[n["id"]] / total_real
        b = 100.0 * n["w"]
        flag = "  <-- off by %.0f points" % abs(r - b) if abs(r - b) >= 3 and real else ""
        print("   %-34s %-16s %7.1f %10.1f %+8.1f%s" % (n["name"][:34], n["key"] or "-", r, b, r - b, flag))
    print("   real questions matching no topic: %d of %d; blueprint weights sum to %.2f" % (unmatched, len(real), sum(n["w"] for n in nodes)))

    mix = difficulty_mix(GRADE)
    for kind, (total, e, m_, h) in CONFIG.items():
        if mix:
            e, h = js_round(total * mix[0]), js_round(total * mix[1])
            m_ = total - e - h
        print("\n3. %s: %d questions, easy/medium/hard %d/%d/%d" % (kind.upper(), total, e, m_, h))
        slots = blueprint(nodes, total, e, m_, h)
        short = 0
        left_out = [n["name"] for n in nodes if n["id"] not in [s[0]["id"] for s in slots]]
        for n, count, want in sorted(slots, key=lambda s: -s[1]):
            have = collections.Counter(q["difficulty"] for q in pool if q.get("topicId") == n["db"] and matches(q.get("subTopic"), n["key"]))
            notes = []
            for d in ("Easy", "Medium", "Hard"):
                if want[d] > have[d]:
                    short += want[d] - have[d]
                    notes.append("SHORT %s: wants %d, bank has %d" % (d.lower(), want[d], have[d]))
                elif want[d] and have[d] < 3 * want[d]:
                    notes.append("thin %s: wants %d, bank has %d" % (d.lower(), want[d], have[d]))
            print("   %-34s %2d  (E%d M%d H%d)   bank E%-3d M%-3d H%-3d %s" % (
                n["name"][:34], count, want["Easy"], want["Medium"], want["Hard"], have["Easy"], have["Medium"], have["Hard"], "; ".join(notes)))
        print("   topics left out of this paper: %s" % (", ".join(left_out) or "none"))
        print("   questions the bank cannot give at the level asked (the generator moves them to another level or topic): %d" % short)


if __name__ == "__main__":
    main()
