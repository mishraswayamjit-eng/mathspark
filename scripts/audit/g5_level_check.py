"""Grade 5 level check: is the bank at the level of the real Grade 5 paper? Reads data only.

    python -X utf8 scripts/audit/g5_level_check.py            # print the tables
    python -X utf8 scripts/audit/g5_level_check.py --write    # also write the three lists
    python -X utf8 scripts/audit/g5_level_check.py --refresh-skills   # re-read the topic audit

The yardstick is the real Grade 5 paper questions in the bank (source g5_final_YYYY, 346 of them).
Each question is measured on:
  steps    thinking steps, the mean of two independent raters (Nov 2026 pass, blind to the label;
           scripts/audit/data/g5_ratings.json, from g5_ratings_extract.py). The 234 g5_authored
           questions written after that pass have no rating.
  trap     a rater saw a trap (the obvious first move gives another option)
  insight  a rater saw that an insight is needed (work backwards, a pattern, two topics at once)
  largest  the largest number in the question text
  words    words in the question text; "story" = 15 words or more
  time     a rough estimate of the seconds a child needs: 20 + words/2 + 30 per step
           + 20 for a trap + 30 for an insight (reading at about 120 words a minute)

The rules that sort every non-real question (real questions are the yardstick and are never listed):

  (a) BELOW GRADE, proposed for retiring from Grade 5 practice. Any one of:
      A1  copy of a lower grade: the question text (letters and digits only, lower case) is the
          text of a Grade 3 or Grade 4 bank question, and either the four options match as a set
          or the text has a number in it (generic stems such as "Which statement is true?" are
          not copies on their own)
      A2  one step on a lower-grade template: both raters counted one step, neither saw a trap or
          an insight, and the text with every number masked is the masked text of a Grade 3 or
          Grade 4 bank question
      A3  one small bare sum: both raters counted one step, neither saw a trap or an insight,
          every number in the text is 100 or less, and the text is 12 words or fewer
  (b) LABEL CHANGE. Checked against the definitions of the rating brief (RATER-BRIEF-G5.md):
      U1  Easy -> Medium, APPLIED: labelled Easy, but both raters counted three or more steps,
          or both saw a trap, or both saw an insight. The brief defines Easy as one step of
          recall or one standard two-operation procedure, familiar form, no trap, so none of
          these can be Easy.
      U2  Medium -> Hard, PROPOSED ONLY: both raters saw an insight, or both counted four or more
          steps and both saw a trap. Not applied: the brief lets "a slight insight" and "a mild
          trap" stay Medium, so this needs a person to look.
      D2  Medium -> Easy, PROPOSED ONLY: both raters counted one step and neither saw a trap or
          insight. Not applied: it would make Easy practice easier still.
  (c) FINE: everything else, with a note where the question is a single step that the rules in
      (a) do not catch (a one-step question with big numbers or in a story).

--write writes design/g5-level/retire.json, relabel.json and ok.json.
"""
import collections
import csv
import io
import json
import math
import os
import re
import statistics
import subprocess
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.append(os.path.join(ROOT, "scripts", "bank"))
sys.path.append(os.path.join(ROOT, "scripts", "audit"))
import bank  # noqa: E402

_argv, sys.argv = sys.argv, sys.argv[:1]  # test_pools reads a grade from argv when imported
import test_pools  # noqa: E402  (mock eligibility, as the mock generator reads it)
sys.argv = _argv

DATA = os.path.join(ROOT, "scripts", "audit", "data")
RATINGS = os.path.join(DATA, "g5_ratings.json")
SKILLS = os.path.join(DATA, "g5_paper_skills.json")
OUT = os.path.join(ROOT, "design", "g5-level")
REAL = re.compile(r"^g5_final_\d{4}$")
LEVELS = ("Easy", "Medium", "Hard")
NUM = re.compile(r"\d[\d,]*(?:\.\d+)?")
GENERATED = ("ai_generated", "ipm_textbook")


# ---------------------------------------------------------------------------
# Measuring one question
# ---------------------------------------------------------------------------

def norm(text):
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def masked(text):
    return re.sub(r"\d+(?: \d+)*", "#", norm(text))


def numbers(text):
    out = []
    for m in NUM.findall(text or ""):
        try:
            out.append(float(m.replace(",", "")))
        except ValueError:
            pass
    return out


def word_count(text):
    return len(re.findall(r"[A-Za-z]{2,}", text or ""))


def options_key(q):
    return tuple(sorted(norm(o.get("text")) for o in q.get("options") or []))


def is_real(q):
    return bool(REAL.match(q.get("source") or ""))


def source_kind(q):
    s = q.get("source") or ""
    if is_real(q):
        return "real paper"
    if s.startswith("variant_generator"):
        return "variants"
    return {"auto_generated_v2": "templated drill", "ai_generated": "AI-written", "ipm_textbook": "textbook",
            "g5_authored": "hand-written", "pdf_extracted": "worksheets", "official_ipm_2020": "real paper copy"}.get(s, s)


def measure(q, ratings):
    text = q.get("questionText") or ""
    ns = numbers(text)
    r = ratings.get(q["id"])
    m = {"words": word_count(text), "largest": max(ns) if ns else 0.0, "nums": len(ns), "rated": r is not None}
    if r:
        sa, ta, ia, _la, sb, tb, ib, _lb, _tie = r
        m.update(steps=(sa + sb) / 2.0, steps_min=min(sa, sb), steps_max=max(sa, sb),
                 trap_any=ta or tb, trap_both=ta and tb, insight_any=ia or ib, insight_both=ia and ib)
        m["one_step"] = sa == 1 and sb == 1 and not (ta or tb or ia or ib)
        m["time"] = 20 + m["words"] / 2.0 + 30 * m["steps"] + (20 if m["trap_any"] else 0) + (30 if m["insight_any"] else 0)
    return m


# ---------------------------------------------------------------------------
# The rules
# ---------------------------------------------------------------------------

def lower_grade_index():
    exact, templ = {}, {}
    for g in (3, 4):
        for q in bank.load_bank(g):
            exact.setdefault(norm(q["questionText"]), []).append((q["id"], options_key(q)))
            templ.setdefault(masked(q["questionText"]), []).append(q["id"])
    return exact, templ


def below_grade(q, m, exact, templ):
    """The below-grade rules (A1, A2, A3) a non-real question meets, with the lower-grade twin."""
    hits = []
    text = q.get("questionText") or ""
    twins = exact.get(norm(text))
    if twins:
        same_opts = [t for t, ok in twins if ok == options_key(q)]
        if same_opts or numbers(text):
            hits.append(("A1", (same_opts or [twins[0][0]])[0]))
    if m.get("one_step"):
        tw = templ.get(masked(text))
        if tw:
            hits.append(("A2", tw[0]))
        ns = numbers(text)
        if m["words"] <= 12 and (not ns or max(ns) <= 100):
            hits.append(("A3", ""))
    return hits


def relabel(q, m):
    if not m["rated"]:
        return None
    d = q.get("difficulty")
    if d == "Easy" and (m["steps_min"] >= 3 or m["trap_both"] or m["insight_both"]):
        return ("U1", "Medium", True)
    if d == "Medium" and (m["insight_both"] or (m["steps_min"] >= 4 and m["trap_both"])):
        return ("U2", "Hard", False)
    if d == "Medium" and m["one_step"]:
        return ("D2", "Easy", False)
    return None


RULE_TEXT = {
    "A1": "copy of a Grade 3/4 bank question",
    "A2": "one step, on a Grade 3/4 template (numbers masked)",
    "A3": "one step, numbers 100 or less, 12 words or fewer",
    "U1": "labelled Easy; both raters: 3+ steps, or a trap, or an insight",
    "U2": "both raters saw an insight, or 4+ steps and a trap",
    "D2": "both raters: one step, no trap, no insight",
}


# ---------------------------------------------------------------------------
# Skills on the real paper (from the topic audit)
# ---------------------------------------------------------------------------

def refresh_skills():
    text = subprocess.run(["git", "show", "topic-audit:design/topic-audit-g4-g5.csv"], cwd=ROOT,
                          capture_output=True, check=True).stdout.decode("utf-8")
    out = {}
    for row in csv.DictReader(io.StringIO(text)):
        ids = (row["g5_all_ids"] or "").split()
        if ids:
            out[row["skill_code"]] = {"skill": row["skill"], "family": row["family"], "verdict": row["verdict"], "ids": ids}
    with io.open(SKILLS, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("%d Grade 5 skills -> %s" % (len(out), os.path.relpath(SKILLS, ROOT)))


STOP = set("the a an of to and in is are what which if be will by for on at with from it its this that as "
           "following find value number numbers his her he she they there how many much each one two three "
           "than then after before given whose has have was were can".split())


def tokens(text):
    return [w for w in re.findall(r"[a-z]+", (text or "").lower()) if w not in STOP and len(w) > 2]


def tfidf(docs):
    df = collections.Counter()
    for d in docs.values():
        df.update(set(d))
    n = float(len(docs))
    vec = {}
    for k, d in docs.items():
        tf = collections.Counter(d)
        v = {w: (c / float(len(d))) * math.log(n / df[w]) for w, c in tf.items()}
        norm2 = math.sqrt(sum(x * x for x in v.values())) or 1.0
        vec[k] = {w: x / norm2 for w, x in v.items()}
    return vec


def cosine(a, b):
    if len(a) > len(b):
        a, b = b, a
    return sum(x * b.get(w, 0.0) for w, x in a.items())


# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------

def med(xs):
    xs = [x for x in xs if x is not None]
    return statistics.median(xs) if xs else None


def pct(xs):
    xs = [x for x in xs if x is not None]
    return 100.0 * sum(1 for x in xs if x) / len(xs) if xs else None


def f(x, fmt="%.0f"):
    return "-" if x is None else fmt % x


def main():
    if "--refresh-skills" in sys.argv:
        refresh_skills()
        return
    write = "--write" in sys.argv
    with io.open(RATINGS, encoding="utf-8") as fh:
        ratings = json.load(fh)
    rows = bank.load_bank(5)
    names = {n["id"]: n["name"] for n in bank.tree_nodes(5)}
    order = [n["id"] for n in bank.tree_nodes(5) if n["id"] in set(q["node"] for q in rows)]
    exact, templ = lower_grade_index()
    meas = {q["id"]: measure(q, ratings) for q in rows}

    # -- 1. Level table per topic ---------------------------------------------------------------
    print("GRADE 5 LEVEL CHECK: %d questions, %d real-paper questions, %d rated twice" % (
        len(rows), sum(1 for q in rows if is_real(q)), sum(1 for q in rows if q["id"] in ratings)))
    print("\n1. Each topic's Easy / Medium / Hard against its real-paper questions (medians; %% of questions)")
    print("   %-16s %-6s %4s %5s %6s %5s %5s %7s %5s %6s %5s" % (
        "topic", "level", "n", "steps", "1step%", "trap%", "ins%", "largest", "words", "story%", "secs"))
    overall = collections.defaultdict(list)
    for node in order:
        qs = [q for q in rows if q["node"] == node]
        for lvl in LEVELS + ("REAL",):
            sub = [q for q in qs if (is_real(q) if lvl == "REAL" else (not is_real(q) and q["difficulty"] == lvl))]
            if not sub:
                continue
            ms = [meas[q["id"]] for q in sub]
            overall[lvl].extend(ms)
            print("   %-16s %-6s %4d %5s %6s %5s %5s %7s %5s %6s %5s" % (
                node[4:], lvl[:6], len(sub), f(med([m.get("steps") for m in ms]), "%.1f"),
                f(pct([m.get("one_step") for m in ms])), f(pct([m.get("trap_any") for m in ms])),
                f(pct([m.get("insight_any") for m in ms])), f(med([m["largest"] for m in ms])),
                f(med([m["words"] for m in ms])), f(pct([m["words"] >= 15 for m in ms])),
                f(med([m.get("time") for m in ms]))))
    print("   %-16s" % "ALL GRADE 5")
    for lvl in LEVELS + ("REAL",):
        ms = overall[lvl]
        print("   %-16s %-6s %4d %5s %6s %5s %5s %7s %5s %6s %5s" % (
            "", lvl[:6], len(ms), f(med([m.get("steps") for m in ms]), "%.1f"), f(pct([m.get("one_step") for m in ms])),
            f(pct([m.get("trap_any") for m in ms])), f(pct([m.get("insight_any") for m in ms])),
            f(med([m["largest"] for m in ms])), f(med([m["words"] for m in ms])),
            f(pct([m["words"] >= 15 for m in ms])), f(med([m.get("time") for m in ms]))))

    # -- 2. Sort every non-real question -------------------------------------------------------
    retire, change, ok = [], [], []
    for q in rows:
        if is_real(q):
            continue
        m = meas[q["id"]]
        base = {"id": q["id"], "node": q["node"], "source": q["source"], "difficulty": q["difficulty"],
                "question": (q.get("questionText") or "")[:160]}
        if m["rated"]:
            base["steps"] = [ratings[q["id"]][0], ratings[q["id"]][4]]
        hits = below_grade(q, m, exact, templ)
        if hits:
            retire.append(dict(base, rules=[h[0] for h in hits], twin=next((h[1] for h in hits if h[1]), "")))
            continue
        rl = relabel(q, m)
        if rl:
            change.append(dict(base, rule=rl[0], to=rl[1], apply=rl[2]))
            continue
        note = "not rated (written after the rating pass)" if not m["rated"] else (
            "one step, not caught by (a): big numbers or a story" if m.get("one_step") else "")
        slim = {k: base[k] for k in ("id", "node", "source", "difficulty")}
        ok.append(dict(slim, note=note) if note else slim)

    print("\n2. Below grade (list a): %d questions" % len(retire))
    rc = collections.Counter(r for x in retire for r in x["rules"])
    for r in ("A1", "A2", "A3"):
        print("   %s %-55s %4d" % (r, RULE_TEXT[r], rc[r]))
    print("   by label: " + ", ".join("%s %d" % (l, sum(1 for x in retire if x["difficulty"] == l)) for l in LEVELS))
    print("   by source: " + ", ".join("%s %d" % kv for kv in collections.Counter(source_kind(x) for x in retire).most_common()))
    print("   %-16s %5s %5s %5s %5s   by source" % ("topic", "all", "Easy", "Med", "Hard"))
    for node in order:
        sub = [x for x in retire if x["node"] == node]
        if not sub:
            continue
        print("   %-16s %5d %5d %5d %5d   %s" % (node[4:], len(sub), *[sum(1 for x in sub if x["difficulty"] == l) for l in LEVELS],
                                               ", ".join("%s %d" % kv for kv in collections.Counter(source_kind(x) for x in sub).most_common())))
    print("   five examples per topic:")
    for node in order:
        sub = [x for x in retire if x["node"] == node]
        for x in sorted(sub, key=lambda x: x["id"])[:: max(1, len(sub) // 5)][:5]:
            print("     %-14s %-34s %-6s %-9s %s" % (node[4:], x["id"][:34], x["difficulty"], "+".join(x["rules"]), x["question"][:70]))

    print("\n3. Label changes (list b): %d" % len(change))
    for r in ("U1", "U2", "D2"):
        sub = [x for x in change if x["rule"] == r]
        print("   %s %-62s %4d  %s" % (r, RULE_TEXT[r], len(sub), "APPLIED" if r == "U1" else "proposed"))
        for x in sub[:5]:
            print("      %-34s %s -> %s  %s" % (x["id"][:34], x["difficulty"], x["to"], x["question"][:70]))

    single = [x for x in ok if x.get("note", "").startswith("one step")]
    print("\n4. Fine (list c): %d; of these %d are single-step questions the rules in (a) leave in, %d are not rated" % (
        len(ok), len(single), sum(1 for x in ok if x.get("note", "").startswith("not rated"))))

    # -- 5. What each topic keeps per level with the retire switch on ---------------------------
    gone = set(x["id"] for x in retire)
    moved = {x["id"]: x["to"] for x in change if x["apply"]}
    print("\n5. Practice pool per topic per level: now -> with list (a) retired (and U1 applied)")
    print("   %-16s %13s %13s %13s %6s   mock-eligible Medium/Hard" % ("topic", "Easy", "Medium", "Hard", "real"))
    for node in order:
        qs = [q for q in rows if q["node"] == node and not is_real(q)]
        now = collections.Counter(q["difficulty"] for q in qs)
        after = collections.Counter(moved.get(q["id"], q["difficulty"]) for q in qs if q["id"] not in gone)
        elig = [q for q in qs if test_pools.mock_eligible(q) and q["id"] not in gone]
        em = collections.Counter(moved.get(q["id"], q["difficulty"]) for q in elig)
        print("   %-16s %13s %13s %13s %6d   M %d H %d" % (
            node[4:], "%d -> %d" % (now["Easy"], after["Easy"]), "%d -> %d" % (now["Medium"], after["Medium"]),
            "%d -> %d" % (now["Hard"], after["Hard"]), sum(1 for q in rows if q["node"] == node and is_real(q)),
            em["Medium"], em["Hard"]))

    # -- 5b. New Medium and Hard questions each exam topic needs for daily mocks ----------------
    shape = test_pools.paper_shape(5) or []
    easy_share, hard_share = test_pools.difficulty_mix(5) or (0.05, 0.35)
    med_share = 1 - easy_share - hard_share
    print("\n5b. Daily 40-question mocks without a repeat (audited paper shape, mix E/M/H %.2f/%.2f/%.2f;"
          " counts only questions a generated test may draw)" % (easy_share, med_share, hard_share))
    print("   %-16s %5s %8s %8s %10s %10s %12s" % ("topic", "slots", "have M", "have H", "10 tests", "30 tests",
                                                "write (30)"))
    for node, w in shape:
        slots = w * 40
        qs = [q for q in rows if q["node"] == node and not is_real(q) and q["id"] not in gone and test_pools.mock_eligible(q)]
        c = collections.Counter(moved.get(q["id"], q["difficulty"]) for q in qs)
        need = lambda days, share: int(math.ceil(slots * days * share))  # noqa: E731
        print("   %-16s %5.1f %8d %8d %10s %10s %12s" % (
            node[4:], slots, c["Medium"], c["Hard"], "M%d H%d" % (need(10, med_share), need(10, hard_share)),
            "M%d H%d" % (need(30, med_share), need(30, hard_share)),
            "M%d H%d" % (max(0, need(30, med_share) - c["Medium"]), max(0, need(30, hard_share) - c["Hard"]))))

    # -- 6. Real-paper skills the bank under-serves -------------------------------------------
    if os.path.exists(SKILLS):
        with io.open(SKILLS, encoding="utf-8") as fh:
            skills = json.load(fh)
        by_id = {q["id"]: q for q in rows}
        docs = {q["id"]: tokens(q.get("questionText")) for q in rows if tokens(q.get("questionText"))}
        vec = tfidf(docs)
        print("\n6. Real-paper skills and the bank's Medium/Hard questions like them (cosine >= 0.30, same topic, not real)")
        print("   %-16s %-14s %4s %5s %5s  %s" % ("topic", "skill", "real", "like", "elig", "paper examples"))
        for code, s in sorted(skills.items(), key=lambda kv: -len(kv[1]["ids"])):
            inbank = [i for i in s["ids"] if i in by_id]
            nodes = collections.Counter(by_id[i]["node"] for i in inbank)
            if not nodes:
                continue
            node = nodes.most_common(1)[0][0]
            like, elig = set(), set()
            for rid in inbank:
                if rid not in vec:
                    continue
                for q in rows:
                    if q["node"] != node or is_real(q) or q["difficulty"] == "Easy" or q["id"] in gone or q["id"] not in vec:
                        continue
                    if cosine(vec[rid], vec[q["id"]]) >= 0.30:
                        like.add(q["id"])
                        if test_pools.mock_eligible(q):
                            elig.add(q["id"])
            print("   %-16s %-14s %4d %5d %5d  %s" % (node[4:], code[:14], len(s["ids"]), len(like), len(elig), " ".join(inbank[:3])))

    if write:
        if not os.path.isdir(OUT):
            os.makedirs(OUT)

        def dump(name, rules, items):
            with io.open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as fh:
                fh.write('{\n "rules": ' + json.dumps(rules, ensure_ascii=False) + ',\n "count": %d,\n "questions": [\n' % len(items))
                for i, x in enumerate(sorted(items, key=lambda x: (x["node"], x["id"]))):
                    fh.write("  " + json.dumps(x, ensure_ascii=False) + ("," if i < len(items) - 1 else "") + "\n")
                fh.write(" ]\n}\n")
        dump("retire.json", {k: RULE_TEXT[k] for k in ("A1", "A2", "A3")}, retire)
        dump("relabel.json", {k: RULE_TEXT[k] + (" (applied)" if k == "U1" else " (proposed)") for k in ("U1", "U2", "D2")}, change)
        dump("ok.json", {"fine": "not caught by any rule above; real-paper questions are not listed"}, ok)
        print("\nwrote design/g5-level/retire.json (%d), relabel.json (%d), ok.json (%d)" % (len(retire), len(change), len(ok)))


if __name__ == "__main__":
    main()
