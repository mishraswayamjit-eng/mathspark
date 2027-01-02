"""Move below-grade Grade 5 questions down to Grade 4, or retire them. Reversible.

    python -X utf8 scripts/fixes/g5_below_grade.py plan [--replan]        # decide; writes the decisions file
    python -X utf8 scripts/fixes/g5_below_grade.py size                   # the sizing table, from the decisions
    python -X utf8 scripts/fixes/g5_below_grade.py apply move [--write]   # move the "move" rows to Grade 4
    python -X utf8 scripts/fixes/g5_below_grade.py apply retire [--write] # take the "retire" rows out of the bank
    python -X utf8 scripts/fixes/g5_below_grade.py undo move|retire [--write]

Which questions: the below-grade list of scripts/audit/g5_level_check.py (rules A1 copy of a Grade 3/4
question, A2 one step on a Grade 3/4 template, A3 one small bare sum). Real past-paper questions are
never touched. For each one `plan` decides, in this order:
  look    needs a human: its id is pinned in code or a test, or its text names Grade 5, or no rule
          below places it with confidence (say which)
  retire  a near-duplicate of a Grade 4 question (the same text, or the same template with the same
          numbers); or the Grade 4 topic would then hold more than TEMPLATE_CAP questions of that
          template; or Grade 4 has no such topic (percentages, speed)
  move    otherwise, to the Grade 4 topic in G4_HOME (a few decided by the text, see home())

A move keeps the id, so children's answers stay attached: the row gets the Grade 4 node, that node's
pool (topicId) and its usual sub-topic label, and lands in data/bank/grade4/<node>.json; its
narration entry moves from data/question-speech/parts/ to parts-g4/<node>.json, and its fix entry (fixes
are Grade 5 only, and apply.py has already written each one into the row) comes out of
data/question-fixes/parts/. The difficulty label
is kept: the rating rubric (steps, trap, insight) is the same for both grades, and a one-step
question with no trap is Easy in either. At the next production deploy scripts/bank/sync.mjs sees the
same id with a new topicId and node and updates the row in place. A moved id still names Grade 5, so
the move also writes it to src/data/movedToGrade4.json, the list Living Maths reads to treat it as
Grade 4 (src/lib/living/movedToGrade4.ts); `undo move` takes it off again.

A retirement takes the row out of the bank, with its narration, lesson and figure entries, as
scripts/fixes/remove_flawed.py does. The database keeps the row; the next deploy's sync marks every
row missing from the bank retired (the default; BANK_RETIRE_MISSING=off stops it), so it stops being
served.

Decisions: scripts/fixes/g5_below_grade.json. What `apply --write` changed, with every original row
and entry, is kept in the same file under "applied", so `undo` puts it all back exactly.
"""
import collections
import glob
import io
import json
import os
import re
import subprocess
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.append(os.path.join(ROOT, "scripts", "bank"))
sys.path.append(os.path.join(ROOT, "scripts", "audit"))
import bank  # noqa: E402
import g5_level_check as lvl  # noqa: E402

RECORD = os.path.join(ROOT, "scripts", "fixes", "g5_below_grade.json")
SPEECH_G5 = os.path.join(ROOT, "data", "question-speech", "parts")
SPEECH_G4 = os.path.join(ROOT, "data", "question-speech", "parts-g4")
TEACH = os.path.join(ROOT, "data", "teach", "parts")
FIGURES = os.path.join(ROOT, "data", "question-figures", "parts")
FIXES = os.path.join(ROOT, "data", "question-fixes", "parts")
TEMPLATE_CAP = 10
# The ids moved to Grade 4 keep naming Grade 5; Living Maths reads this list to treat them as Grade 4.
MOVED = os.path.join(ROOT, "src", "data", "movedToGrade4.json")
MOVED_ABOUT = ("Written by scripts/fixes/g5_below_grade.py (apply move / undo move). Grade 5 questions moved to "
               "Grade 4 keep their ids; Living Maths reads this list (src/lib/living/movedToGrade4.ts). "
               "Do not edit by hand.")

G4_HOME = {
    "gr5_placevalue": "gr4_numbers", "gr5_operations1": "gr4_operations", "gr5_operations2": "gr4_operations",
    "gr5_bodmas": "gr4_operations", "gr5_divisibility": "gr4_factors", "gr5_hcflcm": "gr4_factors",
    "gr5_squares": "gr4_squares", "gr5_algebra": "gr4_algebra", "gr5_equations": "gr4_equations",
    "gr5_fractions": "gr4_fractions", "gr5_decimals": "gr4_decimals", "gr5_sequences": "gr4_sequences",
    "gr5_variation": "gr4_ratio", "gr5_angles": "gr4_angles", "gr5_triangles": "gr4_triangles",
    "gr5_counting": "gr4_counting",
    # decided by the text in home(): gr5_area, gr5_measurement, gr5_percentage
    # no Grade 4 topic: gr5_speed, gr5_interest, gr5_profitloss, gr5_integers, gr5_mixed
}
NO_HOME = ("gr5_speed", "gr5_interest", "gr5_profitloss", "gr5_integers", "gr5_mixed")
GRADE_WORDS = re.compile(r"\b(grade|class|std\.?|standard)\s*(5|v|five)\b", re.I)

# Files whose contents are keyed by question id and rebuilt from the bank or from part files:
# a hit there is not a pin. Nor is a record of an earlier fix (scripts/fixes/*.json).
DERIVED = ("src/data/bank/seedIds.json", "src/data/dailyChallenge/plan.json", "src/data/teach/scripts.json",
           "src/data/questionSpeech/speech.json", "src/data/questionFigures/figures.json",
           "src/data/questionFixes/fixes.json")


def home(q):
    """(Grade 4 node, None) or (None, reason)."""
    node, text = q["node"], (q.get("questionText") or "").lower()
    if node in G4_HOME:
        return G4_HOME[node], None
    if node in NO_HOME:
        return None, "Grade 4 has no %s topic" % node[4:]
    if node == "gr5_area":
        if "circle" in text:
            return "gr4_circle", None
        if "triangle" in text:
            return "gr4_triangles", None
        if "rectangle" in text or "square" in text:
            return "gr4_quads", None
        return None, "area question that names no shape"
    if node == "gr5_measurement":
        if re.search(r"\b(hour|hours|minute|minutes|second|seconds|day|days|week|weeks)\b", text):
            return "gr4_time", None
        return "gr4_units", None
    if node == "gr5_percentage":
        if "%" in text or "percent" in text:
            return None, "Grade 4 has no percentage topic"
        return "gr4_operations", None
    return None, "no Grade 4 topic mapped for %s" % node


def pinned_ids(ids):
    """id -> first file outside the bank and the derived files that names it."""
    out = {}
    pattern = "|".join(re.escape(i) for i in ids)
    if not ids:
        return out
    # Code and tests only. JSON snapshots of what boards serve (src/lib/__tests__/fixtures) and
    # scratch folders are not pins: apply drops a moved or retired id from the snapshots itself.
    cmd = ["git", "grep", "-l", "-E", pattern, "--", "*.ts", "*.tsx", "*.py", "*.mjs", "*.js", "*.cjs",
           ":!scripts/speech/topics/_scratch*", ":!scripts/fixes/g5_below_grade.py"]
    files = subprocess.run(cmd, cwd=ROOT, capture_output=True).stdout.decode("utf-8").split()
    for path in files:
        if path in DERIVED:
            continue
        with io.open(os.path.join(ROOT, path), encoding="utf-8") as f:
            text = f.read()
        for i in ids:
            if i not in out and re.search(r"(?<![A-Za-z0-9_-])%s(?![A-Za-z0-9_-])" % re.escape(i), text):
                out[i] = path
    return out


def texts_of(q):
    # Not the sub-topic label ("Grade 5 — Fractions"): a move replaces it.
    parts = [q.get("questionText") or ""] + list(q.get("hints") or [])
    parts += [s.get("text") or "" for s in q.get("stepByStep") or []]
    parts += list((q.get("misconceptions") or {}).values())
    return " ".join(p for p in parts if isinstance(p, str))


def plan():
    if os.path.exists(RECORD) and "--replan" not in sys.argv:
        raise SystemExit("decisions already made (%s); use --replan to decide again" % os.path.relpath(RECORD, ROOT))
    with io.open(lvl.RATINGS, encoding="utf-8") as f:
        ratings = json.load(f)
    g5 = bank.load_bank(5)
    g4 = bank.load_bank(4)
    exact, templ = lvl.lower_grade_index()
    below = []
    for q in g5:
        if lvl.is_real(q):
            continue
        hits = lvl.below_grade(q, lvl.measure(q, ratings), exact, templ)
        if hits:
            below.append((q, [h[0] for h in hits]))
    pins = pinned_ids([q["id"] for q, _ in below])
    with io.open(os.path.join(ROOT, "src", "data", "teach", "scripts.json"), encoding="utf-8") as f:
        lessons = json.load(f)

    g4_text = {lvl.norm(q["questionText"]): q["id"] for q in g4}
    g4_same = {}
    tcount = collections.Counter()
    for q in g4:
        key = (lvl.masked(q["questionText"]), tuple(sorted(lvl.numbers(q["questionText"]))))
        g4_same.setdefault(key, q["id"])
        tcount[(q["node"], lvl.masked(q["questionText"]))] += 1
    label = {}
    for n in bank.tree_nodes(4):
        c = collections.Counter(q["subTopic"] for q in g4 if q["node"] == n["id"])
        label[n["id"]] = c.most_common(1)[0][0] if c else n["name"]
    db = {n["id"]: n["db"] for n in bank.tree_nodes(4)}

    decisions = {}
    for q, rules in sorted(below, key=lambda x: x[0]["id"]):
        d = {"from": q["node"], "difficulty": q["difficulty"], "source": q["source"], "rules": rules,
             "question": (q.get("questionText") or "")[:140]}
        to, why = home(q)
        lesson_text = json.dumps(lessons.get(q["id"]) or {}, ensure_ascii=False)
        if q["id"] in pins:
            d.update(action="look", why="id is named in %s" % pins[q["id"]])
        elif GRADE_WORDS.search(texts_of(q)) or GRADE_WORDS.search(lesson_text):
            d.update(action="look", why="its text or lesson names Grade 5")
        elif lvl.norm(q["questionText"]) in g4_text:
            d.update(action="retire", why="same text as Grade 4 %s" % g4_text[lvl.norm(q["questionText"])])
        elif (lvl.masked(q["questionText"]), tuple(sorted(lvl.numbers(q["questionText"])))) in g4_same:
            d.update(action="retire", why="same template and numbers as Grade 4 %s" % g4_same[
                (lvl.masked(q["questionText"]), tuple(sorted(lvl.numbers(q["questionText"]))))])
        elif to is None:
            d.update(action="retire" if why.startswith("Grade 4 has no") else "look", why=why)
        elif tcount[(to, lvl.masked(q["questionText"]))] >= TEMPLATE_CAP:
            d.update(action="retire", why="Grade 4 %s already holds %d of this template" % (to, TEMPLATE_CAP))
        else:
            tcount[(to, lvl.masked(q["questionText"]))] += 1
            d.update(action="move", to=to, topicId=db[to], subTopic=label[to], why="below Grade 5; Grade 4 has %s" % to)
        decisions[q["id"]] = d
    record = {"about": "scripts/fixes/g5_below_grade.py", "template_cap": TEMPLATE_CAP, "decisions": decisions, "applied": {}}
    save_record(record)
    c = collections.Counter(d["action"] for d in decisions.values())
    print("%d below-grade questions: move %d, retire %d, look %d -> %s" % (
        len(decisions), c["move"], c["retire"], c["look"], os.path.relpath(RECORD, ROOT)))


def save_record(record):
    with io.open(RECORD, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n")
        f.write(' "about": %s,\n "template_cap": %d,\n' % (json.dumps(record["about"]), record["template_cap"]))
        f.write(' "decisions": {\n')
        items = sorted(record["decisions"].items())
        for i, (k, v) in enumerate(items):
            f.write("  %s: %s%s\n" % (json.dumps(k), json.dumps(v, ensure_ascii=False), "," if i < len(items) - 1 else ""))
        f.write(" },\n")
        f.write(' "applied": {\n')
        kinds = sorted(record["applied"].items())
        for j, (kind, rows) in enumerate(kinds):
            f.write("  %s: {\n" % json.dumps(kind))
            r = sorted(rows.items())
            for i, (k, v) in enumerate(r):
                f.write("   %s: %s%s\n" % (json.dumps(k), json.dumps(v, ensure_ascii=False), "," if i < len(r) - 1 else ""))
            f.write("  }%s\n" % ("," if j < len(kinds) - 1 else ""))
        f.write(" }\n}\n")


def read_moved():
    if not os.path.exists(MOVED):
        return []
    with io.open(MOVED, encoding="utf-8") as f:
        return json.load(f)["ids"]


def save_moved(ids):
    """The moved list Living Maths reads (src/lib/living/movedToGrade4.ts): one id a line, in id order."""
    with io.open(MOVED, "w", encoding="utf-8", newline="\n") as f:
        f.write('{\n "_about": %s,\n "ids": [\n' % json.dumps(MOVED_ABOUT))
        f.write(",\n".join("  %s" % json.dumps(i) for i in ids))
        f.write("\n ]\n}\n" if ids else " ]\n}\n")


def load_record():
    if not os.path.exists(RECORD):
        raise SystemExit("no decisions yet: run plan first")
    with io.open(RECORD, encoding="utf-8") as f:
        return json.load(f)


# -- part files ---------------------------------------------------------------------------------

def read_json(path):
    with io.open(path, encoding="utf-8") as f:
        return json.load(f)


def _styles():
    def one_per_line(d, pad):
        items = list(d.items())
        body = "".join("%s%s: %s%s\n" % (pad, json.dumps(k, ensure_ascii=False), json.dumps(v, ensure_ascii=False),
                                          "," if i < len(items) - 1 else "") for i, (k, v) in enumerate(items))
        return "{\n" + body + "}"
    return {
        "indent1": lambda d: json.dumps(d, ensure_ascii=False, indent=1),
        "indent2": lambda d: json.dumps(d, ensure_ascii=False, indent=2),
        "compact": lambda d: json.dumps(d, ensure_ascii=False, separators=(",", ":")),
        "spaced": lambda d: json.dumps(d, ensure_ascii=False),
        "line2": lambda d: one_per_line(d, "  "),
        "line1": lambda d: one_per_line(d, " "),
    }


def style_of(path):
    """(style name, trailing newline) that reproduces the file byte for byte, or refuse."""
    with io.open(path, encoding="utf-8", newline="") as f:
        raw = f.read()
    data = json.loads(raw)
    body = raw[:-1] if raw.endswith("\n") else raw
    for name, fn in _styles().items():
        if fn(data) == body:
            return name, raw.endswith("\n")
    raise SystemExit("%s: cannot write it back in its own form; nothing changed" % os.path.relpath(path, ROOT))


def dump_like(path, data, template=None):
    """Write a part file in exactly the form it (or, for a new file, the template) was in."""
    name, newline = style_of(path if os.path.exists(path) else template)
    with io.open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(_styles()[name](data) + ("\n" if newline else ""))


def take_entries(folder, ids, write):
    """Remove the ids' entries from every part file in the folder: {id: {file: [position, entry]}}."""
    out = collections.defaultdict(dict)
    todo = []
    for path in sorted(glob.glob(os.path.join(folder, "*.json"))):
        part = read_json(path)
        keys = list(part)
        hit = [k for k in keys if k in ids]
        if not hit:
            continue
        style_of(path)  # refuses before anything is written if a file cannot be written back exactly
        for k in hit:
            out[k][os.path.relpath(path, ROOT).replace("\\", "/")] = [keys.index(k), part[k]]
        todo.append((path, part, hit))
    if write:
        for path, part, hit in todo:
            for k in hit:
                del part[k]
            dump_like(path, part)
    return out


def put_entries(entries, write):
    """entries: {id: {file: [position or None, entry]}} -> put each back where it was. An entry with
    no position goes in id order when the file is sorted by id, else at the end."""
    byfile = collections.defaultdict(list)
    for qid, files in entries.items():
        for rel, (pos, entry) in files.items():
            byfile[rel].append((pos, qid, entry))
    for rel, add in sorted(byfile.items()):
        path = os.path.join(ROOT, rel)
        part = read_json(path) if os.path.exists(path) else {}
        items = list(part.items())
        was_sorted = [k for k, _ in items] == sorted(k for k, _ in items)
        placed = sorted((a for a in add if a[0] is not None), key=lambda a: a[0])
        for pos, qid, entry in placed:
            items.insert(min(pos, len(items)), (qid, entry))
        for _pos, qid, entry in sorted(a for a in add if a[0] is None):
            items.append((qid, entry))
        if was_sorted and any(a[0] is None for a in add):
            items.sort(key=lambda kv: kv[0])
        if write:
            template = next(iter(sorted(glob.glob(os.path.join(os.path.dirname(path), "*.json")))), None)
            dump_like(path, dict(items), template)


# -- apply and undo -----------------------------------------------------------------------------

def apply(kind, write):
    record = load_record()
    if record["applied"].get(kind):
        raise SystemExit("'%s' is already applied; undo it first" % kind)
    want = {k: d for k, d in record["decisions"].items() if d["action"] == kind}
    questions = bank.load_bank()
    by = {q["id"]: q for q in questions}
    missing = [k for k in want if k not in by]
    if missing:
        raise SystemExit("%d decided questions are not in the bank (e.g. %s): replan" % (len(missing), missing[0]))
    applied = {}
    ids = set(want)
    if kind == "move":
        speech = take_entries(SPEECH_G5, ids, write)
        # Fix entries are Grade 5 only (scripts/fixes/apply.py). apply.py has already written every
        # one into the bank row, which the move keeps as it is, so the entry itself comes out.
        fixes = take_entries(FIXES, ids, write)
        for qid, d in sorted(want.items()):
            q = by[qid]
            applied[qid] = {"row": dict(q), "speech": speech.get(qid, {})}
            if qid in fixes:
                applied[qid]["fixes"] = fixes[qid]
            q["node"], q["topicId"], q["subTopic"] = d["to"], d["topicId"], d["subTopic"]
        moved_speech = {}
        for qid, files in speech.items():
            entry = list(files.values())[0][1]
            moved_speech[qid] = {"data/question-speech/parts-g4/%s.json" % want[qid]["to"]: [None, entry]}
        put_entries(moved_speech, write)
        if write:
            bank.save_bank(questions)
            save_moved(sorted(set(read_moved()) | ids))
    else:
        parts = {}
        for folder in (SPEECH_G5, TEACH, FIGURES, FIXES):
            for qid, files in take_entries(folder, ids, write).items():
                parts.setdefault(qid, {}).update(files)
        for qid in sorted(want):
            applied[qid] = {"row": by[qid], "parts": parts.get(qid, {})}
        if write:
            bank.save_bank([q for q in questions if q["id"] not in ids])
    c = collections.Counter(d.get("to") or d["from"] for d in want.values())
    print("%s: %d questions%s" % (kind, len(want), "" if write else " (report only; use --write)"))
    for k, n in c.most_common():
        print("   %-18s %d" % (k, n))
    if write:
        record["applied"][kind] = applied
        save_record(record)
        print("written; the originals are kept in %s under applied.%s" % (os.path.relpath(RECORD, ROOT), kind))


def undo(kind, write):
    record = load_record()
    done = record["applied"].get(kind) or {}
    if not done:
        raise SystemExit("'%s' is not applied" % kind)
    questions = bank.load_bank()
    by = {q["id"]: i for i, q in enumerate(questions)}
    if kind == "move":
        take_entries(SPEECH_G4, set(done), write)
        put_entries({k: v["speech"] for k, v in done.items() if v.get("speech")}, write)
        put_entries({k: v["fixes"] for k, v in done.items() if v.get("fixes")}, write)
        for qid, v in done.items():
            questions[by[qid]] = v["row"]
    else:
        put_entries({k: v["parts"] for k, v in done.items() if v.get("parts")}, write)
        questions.extend(v["row"] for qid, v in done.items() if qid not in by)
    print("undo %s: %d questions%s" % (kind, len(done), "" if write else " (report only; use --write)"))
    if write:
        bank.save_bank(questions)
        if kind == "move":
            save_moved(sorted(set(read_moved()) - set(done)))
        del record["applied"][kind]
        save_record(record)


# -- sizing -------------------------------------------------------------------------------------

PRACTICE_MIN = 15   # per level: a 14-day seen window, three right answers to finish a step, room for misses
DAILY_MIN_EASY = 3  # Daily Challenge: one Easy a day, a topic about every 4 days, no repeat inside 21 days


def size():
    record = load_record()
    dec = record["decisions"]
    applied = record["applied"]
    g5 = bank.load_bank(5)
    if applied:
        # Measure from the bank as it was before anything was applied.
        now = {q["id"]: q for q in g5}
        for kind in applied:
            for qid, v in applied[kind].items():
                now[qid] = v["row"]
        g5 = [q for q in now.values() if bank.grade_of(q["topicId"]) == 5]
    order = [n["id"] for n in bank.tree_nodes(5)]
    print("%-16s %15s %6s %5s %6s %6s %5s %15s  %s" % ("Grade 5 topic", "now E/M/H", "below", "move", "dup", "nohome", "look",
                                                    "after E/M/H", "moves to"))
    tot = collections.Counter()
    for node in order:
        qs = [q for q in g5 if q["node"] == node and not lvl.is_real(q)]
        if not qs:
            continue
        now = collections.Counter(q["difficulty"] for q in qs)
        mine = {k: d for k, d in dec.items() if d["from"] == node}
        act = collections.Counter(d["action"] for d in mine.values())
        dup = sum(1 for d in mine.values() if d["action"] == "retire" and (d["why"].startswith("same") or "template" in d["why"]))
        nohome = act["retire"] - dup
        gone = set(k for k, d in mine.items() if d["action"] in ("move", "retire"))
        after = collections.Counter(q["difficulty"] for q in qs if q["id"] not in gone)
        to = collections.Counter(d["to"] for d in mine.values() if d["action"] == "move")
        low = [l for l in ("Easy", "Medium") if after[l] < PRACTICE_MIN]
        dc = collections.Counter(q["difficulty"] for q in qs if q["id"] not in gone
                                 and q["source"] not in ("ai_generated", "ipm_textbook"))
        if dc["Easy"] < DAILY_MIN_EASY:
            low.append("daily Easy %d" % dc["Easy"])
        print("%-16s %15s %6d %5d %6d %6d %5d %15s  %s%s" % (
            node[4:], "%d/%d/%d" % (now["Easy"], now["Medium"], now["Hard"]), len(mine), act["move"], dup, nohome, act["look"],
            "%d/%d/%d" % (after["Easy"], after["Medium"], after["Hard"]), ", ".join("%s %d" % kv for kv in to.most_common()),
            ("   LOW: %s" % ", ".join(low)) if low else ""))
        tot.update({"below": len(mine), "move": act["move"], "dup": dup, "nohome": nohome, "look": act["look"]})
    print("%-16s %15s %6d %5d %6d %6d %5d" % ("TOTAL", "", tot["below"], tot["move"], tot["dup"], tot["nohome"], tot["look"]))
    looks = [(k, d) for k, d in dec.items() if d["action"] == "look"]
    if looks:
        print("\nneeds a human look:")
        for k, d in sorted(looks):
            print("   %-36s %s" % (k, d["why"]))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    write = "--write" in sys.argv
    if not args:
        raise SystemExit(__doc__)
    if args[0] == "plan":
        plan()
    elif args[0] == "size":
        size()
    elif args[0] in ("apply", "undo") and len(args) > 1 and args[1] in ("move", "retire"):
        (apply if args[0] == "apply" else undo)(args[1], write)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
