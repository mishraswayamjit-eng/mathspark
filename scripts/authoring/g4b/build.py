"""Build the g4b questions: new Grade 4 questions for eight topics (Release 4.1 authoring pass).

    python -X utf8 scripts/authoring/g4b/build.py            # make, check, and write everything
    python -X utf8 scripts/authoring/g4b/build.py --dry      # make and check only; write nothing
    python -X utf8 scripts/authoring/g4b/build.py --show G4_C_TIME_004   # print one question

Topics: gr4_algebra, gr4_equations, gr4_sequences, gr4_puzzles, gr4_units, gr4_time, gr4_ratio,
gr4_ages. Each topic module (t_<topic>.py) lists question types; each type is a generator that
computes its answer two independent ways and asserts they agree (see lib.py).

What it writes (each re-run replaces only this pass's own rows, ids G4_C_*):
  data/bank/grade4/<topic>.json              the questions (through scripts/bank/bank.py)
  data/teach/parts/g4c-<topic>.json          an "Explain it to me" lesson for every question
  data/question-speech/parts-g4/<topic>.json narration entries, merged into the topic's part
  scripts/authoring/g4b/summary.json         kind, level and intended board of every question

Before writing, every question passes: four different options with the key the generator's own
answer; the hint and step rules of scripts/fixes/check.py; the wrong-option note rule
(scripts/authoring/g4_notes.py: every note writes the sum that gives its option, names a number
from the question, or is a "Check it" note that puts the number back into a true sum; every sum
in a note is true); the lesson checker
(scripts/teach/validate.py); the narration checker (scripts/speech/validate.py). Afterwards run
the builds: validate.py --build for teach and speech (see README in this folder).
"""
import argparse
import collections
import hashlib
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "scripts", "bank"))
import bank  # noqa: E402
import lib  # noqa: E402
from lib import PREFIX, SOURCE, Skip  # noqa: E402

TOPICS = ["gr4_algebra", "gr4_equations", "gr4_sequences", "gr4_puzzles", "gr4_units", "gr4_time",
          "gr4_ratio", "gr4_ages"]
LABEL = {
    "gr4_algebra": "Algebraic Expressions",
    "gr4_equations": "Equations",
    "gr4_sequences": "Sequence & Series",
    "gr4_puzzles": "Puzzles & Magic Squares",
    "gr4_units": "Decimal Units of Measurement",
    "gr4_time": "Measurement of Time & Calendar",
    "gr4_ratio": "Grade 4 — Ratio & Proportion",
    "gr4_ages": "Grade 4 — Age Problems",
}
TEACH = os.path.join(ROOT, "data", "teach", "parts")
SPEECH = os.path.join(ROOT, "data", "question-speech", "parts-g4")
SUMMARY = os.path.join(HERE, "summary.json")
LETTERS = "ABCD"


def module_for(topic):
    import importlib
    return importlib.import_module("t_" + topic.replace("gr4_", ""))


def key_slots(topic, n):
    """Where the key sits: every block of four uses each letter once, in a stable shuffled order."""
    out = []
    block = 0
    while len(out) < n:
        perm = [0, 1, 2, 3]
        lib.rng_for("keys", topic, block).shuffle(perm)
        out.extend(perm)
        block += 1
    return out[:n]


def leaks(topic, q, fx):
    """True when a hint states the answer (scripts/fixes/check.py's rule): draw other numbers."""
    row = to_row("probe", topic, q, 0)
    fix = {"hints": row["hints"], "why": "probe"}
    return any("states the answer" in p for p in fx.check_entry("probe", fix, row, "g4b"))


def make_topic(topic, fx):
    """Every question of a topic, as (id, Q), in plan order."""
    mod = module_for(topic)
    made = []
    texts = set()
    for gen, levels in mod.PLAN:
        for i, level in enumerate(levels):
            for attempt in range(400):
                rng = lib.rng_for(topic, gen.__name__, i, attempt)
                try:
                    q = gen(rng, level, i)
                    opts = q.options()
                except Skip:
                    continue
                if lib.norm(q.text) in texts or leaks(topic, q, fx):
                    continue
                texts.add(lib.norm(q.text))
                made.append(q)
                break
            else:
                raise SystemExit("%s: could not make %s #%d" % (topic, gen.__name__, i))
    tag = topic.replace("gr4_", "").upper()
    return [("%s%s_%03d" % (PREFIX, tag, n + 1), q) for n, q in enumerate(made)]


def to_row(qid, topic, q, slot):
    opts = q.options()
    right = opts[0]
    rest = opts[1:]
    ordered = rest[:slot] + [right] + rest[slot:]
    assert ordered[slot] is right
    node = bank.node_by_id()[topic]
    return {
        "id": qid, "node": topic, "topicId": node["db"], "subTopic": LABEL[topic],
        "difficulty": q.difficulty, "questionText": q.text, "questionLatex": "",
        "options": [{"id": LETTERS[i], "text": t} for i, (t, _) in enumerate(ordered)],
        "correctAnswer": LETTERS[slot],
        "hints": list(q.hints),
        "stepByStep": [{"step": i + 1, "text": s} for i, s in enumerate(q.steps)],
        "misconceptions": {LETTERS[i]: n for i, (_, n) in enumerate(ordered)},
        "source": SOURCE,
    }


def to_lesson(qid, q):
    beats = json.loads(json.dumps(q.beats))
    lib.rotate_asks(qid, beats)
    check = dict(q.check) if q.check else None
    if check and not set(lib.re.findall(r"\d+(?:\.\d+)?", check["value"])) <= set(lib.re.findall(r"\d+(?:\.\d+)?", q.right[0])):
        # The keyed answer is worked out from the letter's value (the lesson hands back after
        # "x = ..."): the checker cannot check letter lines against the key, so they are shown as
        # written lines (label), as the existing Grade 4 lessons of this shape do.
        letter = lib.re.compile(r"(?<![A-Za-z])%s(?![A-Za-z])" % check["variable"])
        for b in beats:
            for op in b.get("board", []):
                if op["op"] == "write" and letter.search(op["text"]):
                    op["label"] = True
        check = None
    if check:
        return {"origin": "rule", "check": check, "beats": beats}
    return {"origin": "rule", "beats": beats}


def to_speech(row):
    return {
        "q": lib.speak(row["questionText"]),
        "options": [lib.speak(o["text"]) for o in row["options"]],
        "hints": [lib.speak(h) for h in row["hints"]],
        "steps": [lib.speak(s["text"]) for s in row["stepByStep"]],
    }


# ── Checks ───────────────────────────────────────────────────────────────────

def checkers():
    sys.path.insert(0, os.path.join(ROOT, "scripts", "fixes"))
    import importlib.util

    def load(name, path):
        spec = importlib.util.spec_from_file_location(name, path)
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        return m
    fixes = load("g4b_fixes_check", os.path.join(ROOT, "scripts", "fixes", "check.py"))
    teach = load("g4b_teach_check", os.path.join(ROOT, "scripts", "teach", "validate.py"))
    speech = load("g4b_speech_check", os.path.join(ROOT, "scripts", "speech", "validate.py"))
    return fixes, teach, speech


BANNED = lib.re.compile(r"\b(wrong|incorrect|failed|fail|error)\b", lib.re.I)


def problems_of(row, q, lesson, speech, fx, tc, sc):
    out = []
    qid = row["id"]
    texts = [o["text"] for o in row["options"]]
    if len({lib.norm(t) for t in texts}) != 4:
        out.append("%s: options are not four different texts" % qid)
    if row["options"]["ABCD".index(row["correctAnswer"])]["text"] != q.right[0]:
        out.append("%s: the key is not the generator's answer" % qid)
    for k, n in row["misconceptions"].items():
        if not n.strip():
            out.append("%s: option %s has no note" % (qid, k))
    everything = [row["questionText"]] + texts + row["hints"] + [s["text"] for s in row["stepByStep"]] + list(row["misconceptions"].values())
    for t in everything:
        if BANNED.search(t):
            out.append("%s: a word the tone rule bans in %r" % (qid, t[:60]))
    fix = {"hints": row["hints"], "steps": [{"text": s["text"]} for s in row["stepByStep"]], "why": "g4b authored question"}
    out += fx.check_entry(qid, fix, row, "g4b")
    # Every wrong option's note says where its number comes from and is true for it.
    out += lib.note_problems(row)
    out += tc.check_script(qid, lesson, row)
    out += sc.check_entry(qid, speech, row)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--show")
    ap.add_argument("--topic", action="append")
    args = ap.parse_args()
    topics = args.topic or TOPICS
    fx, tc, sc = checkers()

    rows, lessons, speeches, summary, problems = {}, {}, {}, {}, []
    for topic in topics:
        made = make_topic(topic, fx)
        slots = key_slots(topic, len(made))
        for (qid, q), slot in zip(made, slots):
            row = to_row(qid, topic, q, slot)
            lesson = to_lesson(qid, q)
            speech = to_speech(row)
            problems += problems_of(row, q, lesson, speech, fx, tc, sc)
            rows[qid] = row
            lessons.setdefault(topic, {})[qid] = lesson
            speeches.setdefault(topic, {})[qid] = speech
            summary[qid] = {"topic": topic, "kind": q.kind, "difficulty": q.difficulty, "board": q.board}

    if args.show:
        r = rows[args.show]
        print(json.dumps(r, ensure_ascii=False, indent=1))
        print(json.dumps(lessons[r["node"]][args.show], ensure_ascii=False, indent=1))
        print(json.dumps(speeches[r["node"]][args.show], ensure_ascii=False, indent=1))

    by = collections.defaultdict(collections.Counter)
    kinds = collections.defaultdict(collections.Counter)
    for qid, s in summary.items():
        by[s["topic"]][s["difficulty"]] += 1
        kinds[s["topic"]][s["kind"]] += 1
    for t in topics:
        c = by[t]
        print("%-15s %3d  Easy %2d  Medium %2d  Hard %2d  types %d" % (t, sum(c.values()), c["Easy"], c["Medium"], c["Hard"], len(kinds[t])))
    if problems:
        print("\n%d PROBLEMS" % len(problems))
        for p in problems[:80]:
            print("  " + p)
        sys.exit(1)
    print("all %d questions pass the checks" % len(rows))
    if args.dry:
        return

    # The bank: drop this pass's old rows of these topics, add the new ones.
    questions = [q for q in bank.load_bank() if not (q["id"].startswith(PREFIX) and q.get("node") in topics)]
    have = {q["id"] for q in questions}
    clash = sorted(set(rows) & have)
    if clash:
        raise SystemExit("ids already in the bank: %s" % ", ".join(clash[:10]))
    texts = {lib.norm(q["questionText"]) for q in questions if str(q.get("node") or "").startswith("gr4_")}
    dup = [qid for qid, r in rows.items() if lib.norm(r["questionText"]) in texts]
    if dup:
        raise SystemExit("same text as a question already in the bank: %s" % ", ".join(dup[:10]))
    for r in rows.values():
        if bank.assign_node(dict(r), bank.tree_nodes()) != r["node"]:
            raise SystemExit("%s does not land in %s" % (r["id"], r["node"]))
    bank.save_bank(questions + list(rows.values()))

    for topic in topics:
        path = os.path.join(TEACH, "g4c-%s.json" % topic)
        with io.open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(dict(sorted(lessons[topic].items())), f, ensure_ascii=False, indent=1)
            f.write("\n")
        path = os.path.join(SPEECH, "%s.json" % topic)
        with io.open(path, encoding="utf-8") as f:
            part = json.load(f)
        part = {k: v for k, v in part.items() if not k.startswith(PREFIX)}
        part.update(speeches[topic])
        with io.open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(dict(sorted(part.items())), f, ensure_ascii=False, indent=1)
            f.write("\n")
    old = {}
    if os.path.exists(SUMMARY):
        with io.open(SUMMARY, encoding="utf-8") as f:
            old = {k: v for k, v in json.load(f).items() if v["topic"] not in topics}
    old.update(summary)
    with io.open(SUMMARY, "w", encoding="utf-8", newline="\n") as f:
        json.dump(dict(sorted(old.items())), f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("wrote %d questions, their lessons and narration" % len(rows))


if __name__ == "__main__":
    main()
