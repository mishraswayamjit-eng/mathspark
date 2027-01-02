"""Build Grade 5 Easy questions (ids G5D_*) for the topics whose Easy level was nearly empty, by script.

    python -X utf8 scripts/authoring/build_g5_easy.py                  # generate and check everything, write nothing
    python -X utf8 scripts/authoring/build_g5_easy.py --only gr5_angles    # one topic (same rows as the full build)
    python -X utf8 scripts/authoring/build_g5_easy.py --write          # ... then write the bank, lessons and narration
    python -X utf8 scripts/authoring/build_g5_easy.py --show G5D_ANGLES_001
    python -X utf8 scripts/authoring/build_g5_easy.py --dump <file>    # rows + lessons as JSON (for the Living probe)

Why: on Angles & Lines, Counting & Number Formation, Sequences & Series and Square Numbers & Roots
the Easy level (and the Mixed ladder's Warm-up step) had 3, 3, 4 and 9 always-served questions.
This round adds 12 Easy questions to each.

Same method and the same strict checks as round two (build_g5_exam2.py, examlib.py): every
answer is computed by the type functions in g5d_*.py with exact arithmetic and derived a second,
independent way (need() stops the build if the two disagree); every wrong choice is a named slip
(text, note, calc) whose arithmetic the build recomputes from the string and compares with the
number shown (examlib.strict_problems); every question passes the repo's own checkers
(scripts/fixes/check.py, scripts/teach/validate.py, scripts/speech/validate.py, the kind-note
rules). Nothing here calls a model or the network, and the output is deterministic (fixed seed).

"Easy" here is Grade 5 Easy for IPM exam preparation: one step or a simple two-step in a familiar
form, with no trap, but on the Grade 5 syllabus of the topic. So that no question is below grade,
the build also refuses (draws again) a question whose text
  * repeats a question of any grade (letters and digits only, lower case), or whose two or more
    numbers are the numbers of a question already in the same topic (same multiset), or
  * with every number masked, is the masked text of a Grade 3 or Grade 4 question (rule A2 of
    scripts/audit/g5_level_check.py), or
  * is a small bare sum: 12 words or fewer with every number 100 or less (rule A3's shape).

Also enforced per topic: the counts in TARGETS, at least MIN_TYPES question types, no template
more than MAX_PER_TYPE times, four distinct choices, the keyed letter spread evenly (each run of
four questions uses A, B, C and D once).

Writes (with --write):
  data/bank/grade5/<topic>.json             through scripts/bank/bank.py save_bank (rows G5D_*)
  data/teach/parts/authored-07-easy-g5d.json   "Explain it to me" lessons
  data/question-speech/parts/<topic>.json   narration, merged into the topic part files
Then run, to rebuild what the app serves:
  python -X utf8 scripts/teach/validate.py --build
  python -X utf8 scripts/speech/validate.py --build

Never edit the written JSON by hand: change a generator and run this again.
"""
import argparse
import collections
import importlib
import io
import json
import os
import re
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import examlib  # noqa: E402
from examlib import ROOT, AuthoringError, Retry, assemble, bank, need, speech_common  # noqa: E402

ID_PREFIX = "G5D_"
SEED = 20270103
MAX_PER_TYPE = 6
MIN_TYPES = 6
TEACH_PART = os.path.join(ROOT, "data", "teach", "parts", "authored-07-easy-g5d.json")
SPEECH_PARTS = os.path.join(ROOT, "data", "question-speech", "parts")

# node -> module, and how many questions of each level it must make.
MODULES = [
    ("gr5_angles", "g5d_angles"),
    ("gr5_counting", "g5d_counting"),
    ("gr5_sequences", "g5d_sequences"),
    ("gr5_squares", "g5d_squares"),
]
TARGETS = {
    "gr5_angles": {"Easy": 12},
    "gr5_counting": {"Easy": 12},
    "gr5_sequences": {"Easy": 12},
    "gr5_squares": {"Easy": 12},
}


# ── Below-grade and duplicate guards (the shapes of g5_level_check.py's rules) ─────────────────

def norm(text):
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def masked(text):
    return re.sub(r"\d+(?: \d+)*", "#", norm(text))


_NUM = re.compile(r"\d+(?:[.,]\d+)*")


def number_set(text):
    return tuple(sorted(x.replace(",", "") for x in _NUM.findall(text or "")))


def word_count(text):
    return len(re.findall(r"[A-Za-z]{2,}", text or ""))


def small_bare_sum(text):
    nums = [float(x.replace(",", "")) for x in _NUM.findall(text or "")]
    return word_count(text) <= 12 and (not nums or max(nums) <= 100)


class Guards:
    def __init__(self):
        everything = [q for q in bank.load_bank() if not q["id"].startswith(ID_PREFIX)]
        self.texts = {norm(q["questionText"]) for q in everything}
        self.lower = set()
        for g in (3, 4):
            self.lower |= {masked(q["questionText"]) for q in bank.load_bank(g)}
        self.topic_numbers = collections.defaultdict(set)
        for q in everything:
            if q.get("node"):
                self.topic_numbers[q["node"]].add(number_set(q["questionText"]))

    def refuse(self, node, text, made):
        """A reason to draw again, or None."""
        t = norm(text)
        if t in self.texts or any(t == norm(r["questionText"]) for r in made):
            return "repeats a bank question"
        nums = number_set(text)
        if len(nums) >= 2 and (nums in self.topic_numbers[node] or any(
                r["node"] == node and number_set(r["questionText"]) == nums for r in made)):
            return "the same numbers as a question of the topic"
        if masked(text) in self.lower:
            return "a Grade 3/4 template"
        if small_bare_sum(text):
            return "a small bare sum"
        return None


def load_modules(only=None):
    mods = []
    for node, name in MODULES:
        if only and node != only:
            continue
        try:
            mod = importlib.import_module(name)
        except ModuleNotFoundError as e:
            if e.name != name:
                raise
            continue
        need(mod.NODE == node, "%s: NODE is %s, expected %s" % (name, mod.NODE, node))
        mods.append(mod)
    return mods


def build(only=None):
    guards = Guards()
    rows, lessons, speech, meta = [], {}, {}, []
    refused = collections.Counter()
    for mod in load_modules(only):
        rng = random.Random("%s:%s" % (SEED, mod.NODE))
        number = 0
        slots = []
        per_type = collections.Counter()
        for type_id, difficulty, count, fn in mod.TYPES:
            keys, per_tpl = set(), collections.Counter()
            made = 0
            tries = 0
            while made < count:
                tries += 1
                if tries > 4000:
                    raise AuthoringError("%s/%s: could not draw %d clean questions" % (mod.NODE, type_id, count))
                try:
                    tpl, it = fn(rng, made)
                except Retry:
                    continue
                if it["key"] in keys or per_tpl[tpl] >= MAX_PER_TYPE:
                    continue
                why = guards.refuse(mod.NODE, it["q"], rows)
                if why:
                    refused[why] += 1
                    continue
                if not slots:
                    slots = [0, 1, 2, 3]
                    rng.shuffle(slots)
                number += 1
                slot = slots.pop()
                try:
                    row, les, sp = assemble(mod.NODE, number, type_id, tpl, difficulty, it, slot,
                                            id_prefix=ID_PREFIX, strict=True)
                except Retry:
                    number -= 1
                    slots.append(slot)
                    continue
                keys.add(it["key"])
                per_tpl[tpl] += 1
                per_type[type_id] += 1
                made += 1
                rows.append(row)
                lessons[row["id"]] = les
                speech[row["id"]] = sp
                meta.append((row["id"], mod.NODE, type_id, tpl, difficulty))
        # The topic's shape.
        mine = [m for m in meta if m[1] == mod.NODE]
        got = collections.Counter(m[4] for m in mine)
        need(dict(got) == TARGETS[mod.NODE], "%s: made %s, target %s" % (mod.NODE, dict(got), TARGETS[mod.NODE]))
        need(len(per_type) >= MIN_TYPES, "%s: only %d question types" % (mod.NODE, len(per_type)))
        worst = max(per_type.values())
        need(worst <= MAX_PER_TYPE, "%s: a type is used %d times" % (mod.NODE, worst))
        letters = collections.Counter(r["correctAnswer"] for r in rows if r["node"] == mod.NODE)
        need(max(letters.values()) - min(letters.get(x, 0) for x in "ABCD") <= 1,
             "%s: keyed letters not spread evenly: %s" % (mod.NODE, dict(letters)))
    return rows, lessons, speech, meta, refused


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1) + "\n"


def bank_row(r):
    return {k: v for k, v in r.items() if not k.startswith("_")}


def write(rows, lessons, speech):
    questions = [q for q in bank.load_bank() if not q["id"].startswith(ID_PREFIX)]
    bank.save_bank(questions + [bank_row(r) for r in rows])
    with io.open(TEACH_PART, "w", encoding="utf-8", newline="\n") as f:
        f.write(dump({k: lessons[k] for k in sorted(lessons)}))
    by_topic = collections.defaultdict(dict)
    for r in rows:
        by_topic[speech_common.topic_of(r)][r["id"]] = speech[r["id"]]
    for topic in speech_common.TOPICS:
        path = os.path.join(SPEECH_PARTS, topic + ".json")
        with io.open(path, encoding="utf-8") as f:
            part = json.load(f)
        kept = {k: v for k, v in part.items() if not k.startswith(ID_PREFIX)}
        kept.update({k: by_topic[topic][k] for k in sorted(by_topic[topic])})
        if kept != part:
            with io.open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(dump(kept))


def report(meta, rows, refused):
    by = collections.Counter((m[1], m[4]) for m in meta)
    types = collections.defaultdict(collections.Counter)
    for m in meta:
        types[m[1]][(m[2], m[4])] += 1
    for node in sorted(types):
        letters = collections.Counter(r["correctAnswer"] for r in rows if r["node"] == node)
        print("%s: %s, %d types, keys %s" % (
            node, ", ".join("%d %s" % (by[(node, d)], d) for d in ("Easy", "Medium", "Hard") if by[(node, d)]),
            len({t for t, _ in types[node]}), " ".join("%s%d" % (x, letters[x]) for x in "ABCD")))
        for (t, d), c in sorted(types[node].items()):
            print("    %-28s %-6s %2d" % (t, d, c))
    if refused:
        print("drawn again by the guards: %s" % ", ".join("%s %d" % kv for kv in sorted(refused.items())))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--show")
    ap.add_argument("--dump")
    args = ap.parse_args()
    need(not (args.write and args.only), "--write always builds every topic; drop --only")
    rows, lessons, speech, meta, refused = build(args.only)
    if args.show:
        r = next(x for x in rows if x["id"] == args.show)
        print(json.dumps(r, ensure_ascii=False, indent=1))
        print(json.dumps(lessons[r["id"]], ensure_ascii=False, indent=1))
        return
    report(meta, rows, refused)
    print("%d questions built and checked" % len(rows))
    if args.dump:
        types = {m[0]: (m[2], m[3]) for m in meta}
        out = []
        for r in rows:
            keyed = r["options"]["ABCD".index(r["correctAnswer"])]["text"]
            out.append({"id": r["id"], "node": r["node"], "type": types[r["id"]][0], "tpl": types[r["id"]][1],
                        "difficulty": r["difficulty"], "keyed": keyed, "questionText": r["questionText"],
                        "beats": lessons[r["id"]]["beats"]})
        with io.open(args.dump, "w", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps(out, ensure_ascii=False))
        print("dumped to", args.dump)
    if args.write:
        write(rows, lessons, speech)
        print("written")


if __name__ == "__main__":
    main()
