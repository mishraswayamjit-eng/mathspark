"""Content integrity audit: every store a child can be given content from, checked for the
things that leave a child stuck or misled.

    python -X utf8 scripts/audit/content_integrity.py            # tables to stdout
    python -X utf8 scripts/audit/content_integrity.py --json     # also writes scripts/audit/data/integrity_summary.json
    python -X utf8 scripts/audit/content_integrity.py --examples gr5_no_steps   # list ids for one class

Reads only files in the repo (data/, src/data/). Changes nothing. No database: production may
hold older database-only rows (the bank sync never deletes; it retires them by default
since 2 Jan 2027, unless BANK_RETIRE_MISSING=off), which this audit cannot see.

What a child sees is the bank row with the fix overlay laid on top (src/lib/questionFixes.ts),
so fixes.json is applied before any check. Per-option notes go through src/lib/kindNote.ts
before a child reads them; a note that gate hides counts as no note here.

The rules for the classes that CI guards (src/lib/__tests__/contentIntegrity.test.ts) are kept
identical to the TypeScript copy there: FILLER_HINT, FILLER_STEP, FILLER_NOTE, the kind-note gate,
real_steps, states_answer, FIGURE_REF, telegraphic. Change both together.
"""
from __future__ import annotations

import collections
import glob
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def load(rel: str):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return json.load(f)


# ── Filler, found by frequency analysis over the bank and the drills ─────────────────────────
# A hint is filler when it would fit any question: it names no quantity, method or fact of
# this one. Found by counting identical hint texts across data/bank (top entries appear
# 2,800+ times) and keeping the topic-free ones.
FILLER_HINT = re.compile(
    r"^(?:"
    r"read the question (?:carefully|again)\b.*"
    r"|think step by step\b.*"
    r"|try working step by step\.?"
    r"|try each (?:answer|option)\b.*"
    r"|check (?:your answer|if your answer|that your answer)\b.*"
    r"|think about (?:which|what) (?:method|operation|formula)\b.*"
    r"|work (?:it )?out step by step\.?"
    r"|look at the options\b.*"
    r"|use the given information\b.*"
    r")$",
    re.I,
)
# A step is filler when it only names the option letter or says "apply the method".
FILLER_STEP = re.compile(
    r"^(?:"
    r"(?:so,? )?(?:the )?(?:correct )?(?:answer|option) (?:is )?:? ?\(?[a-d]\)?\.?!?"
    r"|answer:? ?\(?[a-d]\)?\.?"
    r"|apply the relevant formula or method to compute the answer\.?"
    r"|solve (?:it )?step by step\.?"
    r")$",
    re.I,
)
# A wrong-option note is filler when it carries no reason ("Not quite!", "Try again").
FILLER_NOTE = re.compile(
    r"^(?:not quite(?: [-—–]+ try again)?!?\.?|try again!?\.?|incorrect\.?|wrong\.?|no\.?|oops!?\.?"
    r"|read the question again\b.*|recheck your (?:work|answer|calculation)\.?)$",
    re.I,
)
# src/lib/kindNote.ts, revealed:true (the answer is on screen when the note shows after "Show me"
# or on a results page). Kept in step by hand; the TS test imports the real gate.
KIND_FORBIDDEN = re.compile(r"\b(?:wrong\w*|incorrect\w*|error\w*|erroneous\w*|fail\w*)\b", re.I)
KIND_THIRD = re.compile(r"\b(?:students?|learners?|pupils?)\b|\b(?:the|a|this|that)\s+child\b", re.I)
KIND_DRAFT = re.compile(
    r"\bwait\b|\blet me\b|\brecalculat\w*|\bactually\b|\bmore likely\b|\bhmm+\b|\btodo\b|\?\?|\bcheck this\b", re.I)
KIND_MAX = 300
# kindNote.ts PLACEHOLDER: "Not quite!", "Try again", "Correct!" teach nothing and are never shown.
KIND_PLACEHOLDER = re.compile(
    r"^(?:not quite|not quite\s*[—–-]\s*(?:try again|keep going)|try again|keep trying|good try|correct|right"
    r"|well done|well done!?\s*correct|nice try|almost)[.!\s]*$", re.I)

# Words child-facing copy must never say (CLAUDE.md tone rule), as whole words.
FORBIDDEN_WORD = re.compile(r"\b(?:wrong|incorrect|failed|fail|error)\b", re.I)
# "percentage error" and similar are maths, not a verdict on the child.
FORBIDDEN_OK = re.compile(r"\b(?:percentage|percent|relative|absolute|rounding)\s+error\b", re.I)

# A question that points at something to look at.
FIGURE_REF = re.compile(
    r"\b(?:in the (?:figure|diagram|picture|graph|table|image|chart|grid)"
    r"|(?:shown|drawn) (?:below|above|alongside|here)"
    r"|(?:the|this) (?:following|adjoining|given|above) (?:figure|diagram|table|graph|picture|chart)"
    r"|(?:see|look at|study|observe) the (?:figure|diagram|picture|table|graph|chart)"
    r"|(?:figure|diagram|table|graph|picture) (?:below|above)"
    r"|(?:the|this) (?:bar graph|pie chart|pictograph)"
    r"|the figure|the diagram|the shaded (?:part|region|portion)"
    r")\b",
    re.I,
)
INLINE_TABLE = re.compile(r"\||\\begin\{(?:array|tabular)\}|\n.*\d.*\n.*\d")

QUESTION_WORDS = {
    'what', 'how', 'which', 'who', 'whom', 'whose', 'when', 'where', 'why', 'find', 'is', 'are', 'can',
    'do', 'does', 'did', 'will', 'would', 'should', 'could', 'if', 'calculate', 'compute', 'write',
    'express', 'evaluate', 'simplify', 'name', 'state', 'give', 'choose', 'select', 'identify', 'was',
    'were', 'has', 'have', 'solve', 'determine', 'convert', 'round', 'arrange', 'estimate', 'show',
}
WORD = re.compile(r"[A-Za-z]+")


def norm(s) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()


def is_real_hint(h) -> bool:
    t = norm(h)
    return bool(t) and not FILLER_HINT.match(t)


def step_text(s) -> str:
    if isinstance(s, str):
        return norm(s)
    if not isinstance(s, dict):
        return ''
    parts = [s.get('text'), s.get('instruction'), s.get('latex'), s.get('math')]
    return norm(' '.join(str(p) for p in parts if p))


def real_steps(steps) -> list[str]:
    out = []
    for s in steps or []:
        t = step_text(s)
        if t and not FILLER_STEP.match(t):
            out.append(t)
    return out


def kind_note_ok(note) -> bool:
    t = norm(note)
    if not t or KIND_PLACEHOLDER.match(t) or len(t) > KIND_MAX:
        return False
    return not (KIND_FORBIDDEN.search(t) or KIND_THIRD.search(t) or KIND_DRAFT.search(t))


def useful_note(note) -> bool:
    return kind_note_ok(note) and not FILLER_NOTE.match(norm(note))


# ── "Does this text state the keyed answer?" ────────────────────────────────────────────────
FRAC = re.compile(r"\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}")
NUM = re.compile(r"\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?")


def flatten_math(s: str) -> str:
    s = (s or '').replace('{,}', ',')
    for _ in range(3):
        s = FRAC.sub(r" \1/\2", s)
    s = re.sub(r"(\d),(?=\d{2,3}\b)", r"\1", s)          # 1,200 → 1200 (also Indian 1,20,000)
    s = re.sub(r"\\boxed\{([^{}]*)\}", r"\1", s)
    s = re.sub(r"\\(?:text|mathrm|mathbf)\{([^{}]*)\}", r"\1", s)
    s = s.replace('\\%', '%').replace('\\,', ' ').replace('\\ ', ' ')
    s = re.sub(r"\\[a-zA-Z]+", " ", s)
    s = s.replace('{', ' ').replace('}', ' ').replace('$', ' ')
    s = s.replace('\u2212', '-').replace('\u00bd', '1/2').replace('\u00bc', '1/4').replace('\u00be', '3/4')
    return s


def numbers(s: str) -> list[str]:
    out = []
    for n in NUM.findall(flatten_math(s)):
        if '.' in n and '/' not in n:
            n = n.rstrip('0').rstrip('.') if n.rstrip('0').rstrip('.') else '0'
        out.append(n)
    return out


def squash(s: str) -> str:
    return re.sub(r"\s+", "", flatten_math(s).lower().replace('\u2212', '-'))


def states_answer(text: str, answer_text: str, key: str = '') -> bool:
    """True when `text` states the keyed option: every number of the answer appears in the text,
    or (an answer with no number) the answer itself does, spaces ignored; or the text names the
    keyed letter ("option B", "the answer is B") alongside other working."""
    ans = norm(answer_text)
    if not ans:
        return False
    if key and re.search(r"\b(?:option|answer is|choice)\s*\(?" + key + r"\)?(?![A-Za-z])", text):
        return True
    ans_nums = numbers(ans)
    if ans_nums:
        have = set(numbers(text))
        return all(n in have for n in ans_nums)
    a = squash(ans)
    return bool(a) and a in squash(text)


ABBREV = re.compile(r"\b(?:sq|cm|mm|km|m|kg|g|rs|hr|hrs|min|sec|no|nos|approx|etc|i\.e|e\.g|mr|mrs|dr|st)\.$", re.I)


def telegraphic(q: str) -> bool:
    """A question whose asking part is a bare noun phrase: "… Total handshakes?", "… Perimeter?".
    The last fragment (after the last sentence end, colon or line break; abbreviations such as
    "sq." do not end a sentence) has at most three words, at least one a real word of three or
    more letters, and does not start with a question word or an instruction."""
    t = norm(q)
    if not t.endswith('?'):
        return False
    t = re.sub(r"\b((?:[A-Za-z]\.){2,})", lambda m: m.group(1).replace('.', ''), t)   # H.C.F., p.a.
    raw = [p for p in re.split(r"(?<=[.!?:])\s+", t) if p.strip()]
    parts: list[str] = []
    for p in raw:
        if parts and ABBREV.search(parts[-1]):
            parts[-1] = parts[-1] + ' ' + p
        else:
            parts.append(p)
    last = parts[-1] if parts else t
    if '=' in last or not re.match(r"[A-Za-z]", last):
        return False   # "… 2.1 × 0.24 = ?" asks for a value; not a bare noun phrase
    words = WORD.findall(last)
    if not words or len(words) > 3 or not any(len(w) >= 3 for w in words):
        return False
    return words[0].lower() not in QUESTION_WORDS


LETTERS = ['A', 'B', 'C', 'D']


def options_of(q) -> list[tuple[str, str]]:
    opts = q.get('options')
    if isinstance(opts, list):
        out = []
        for i, o in enumerate(opts):
            if isinstance(o, dict):
                out.append((str(o.get('id') or LETTERS[i] if i < 4 else ''), norm(o.get('text'))))
            else:
                out.append((LETTERS[i] if i < 4 else str(i), norm(o)))
        return out
    return []


OTHER_LETTER = re.compile(r"\b(?:answer|option)\s*(?:is\s*)?:?\s*\(?([A-D])\)?(?=[\s.!,)]|$)")
PRAISE = re.compile(r"^(?:well done|correct[!.]|correct$|great job|excellent|that's right!|you got it|good job|yes[!,])", re.I)


def check_mcq(q, has_figure: bool = False) -> set[str]:
    """Flags for one multiple-choice item in the bank shape."""
    flags: set[str] = set()
    opts = options_of(q)
    key = norm(q.get('correctAnswer')).upper()
    texts = {i: t for i, t in opts}
    if key not in texts or not texts.get(key):
        flags.add('key_not_in_options')
    if len(opts) < 4 or any(not t for _, t in opts):
        flags.add('empty_option')
    seen = [re.sub(r"\s+", "", t.lower()) for _, t in opts if t]
    if len(seen) != len(set(seen)):
        flags.add('duplicate_options')
    answer_text = texts.get(key, '')

    hints = q.get('hints') or []
    if not any(is_real_hint(h) for h in hints):
        flags.add('no_real_hint')
    if any(norm(h) and FILLER_HINT.match(norm(h)) for h in hints):
        flags.add('filler_hint')

    steps = q.get('stepByStep') or []
    rs = real_steps(steps)
    if not rs:
        flags.add('no_steps')
    if len(rs) < 2:
        flags.add('steps_lt2')
    if rs and not states_answer(rs[-1], answer_text, key):
        # Many solutions end on a check line; accept the answer in either of the last two steps.
        if not (len(rs) >= 2 and states_answer(rs[-2], answer_text, key)):
            flags.add('last_step_no_answer')
    if any(FILLER_STEP.match(step_text(s)) for s in steps if step_text(s)):
        flags.add('letter_only_step')
    for blob in [step_text(s) for s in steps] + [norm(h) for h in hints]:
        m = OTHER_LETTER.search(blob)
        if m and key in LETTERS and m.group(1) != key:
            flags.add('names_other_letter')
            break

    notes = q.get('misconceptions') or {}
    wrong = [L for L, _ in opts if L != key]
    if not any(useful_note(notes.get(L)) for L in wrong):
        flags.add('no_useful_note')
    if any(PRAISE.match(norm(notes.get(L))) for L in wrong):
        flags.add('wrong_note_praises')
    cn = norm(notes.get(key))
    if cn and re.search(r"\bnot quite\b|\bincorrect\b|\bwrong\b|\btry again\b", cn, re.I):
        flags.add('correct_note_contradicts')

    text = norm(q.get('questionText'))
    if FIGURE_REF.search(text) and not has_figure and not INLINE_TABLE.search(str(q.get('questionText') or '')):
        flags.add('figure_missing')
    if telegraphic(text):
        flags.add('telegraphic')
    copy = [norm(h) for h in hints] + [step_text(s) for s in steps]
    for c in copy:
        if FORBIDDEN_WORD.search(c) and not FORBIDDEN_OK.search(c):
            flags.add('forbidden_word')
            break
    return flags


# ── Loading ──────────────────────────────────────────────────────────────────────────────────
def load_bank() -> list[dict]:
    rows = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'bank', 'grade*', '*.json'))):
        grade = int(re.search(r"grade(\d)", f).group(1))
        with open(f, encoding='utf-8') as fh:
            for q in json.load(fh):
                q = dict(q)
                q['_grade'] = grade
                q['_file'] = os.path.relpath(f, ROOT).replace('\\', '/')
                rows.append(q)
    return rows


def apply_fixes(rows: list[dict], fixes: dict) -> None:
    for q in rows:
        fx = fixes.get(q['id'])
        if not fx:
            continue
        if isinstance(fx.get('questionText'), str):
            q['questionText'] = fx['questionText']
        if isinstance(fx.get('options'), list) and len(fx['options']) == 4:
            q['options'] = [{'id': LETTERS[i], 'text': fx['options'][i]} for i in range(4)]
        if isinstance(fx.get('hints'), list) and len(fx['hints']) == 3:
            q['hints'] = fx['hints']
        if isinstance(fx.get('steps'), list):
            q['stepByStep'] = fx['steps']


def diagram_ids() -> set[str]:
    with open(os.path.join(ROOT, 'src', 'data', 'questionDiagrams.ts'), encoding='utf-8') as f:
        return set(re.findall(r"^\s*'([A-Za-z0-9_\-]+)'\s*:\s*\{", f.read(), re.M))


def ts_string_list(rel: str, name: str) -> list[str]:
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        src = f.read()
    m = re.search(name + r"[^=]*=\s*\[(.*?)\];", src, re.S)
    return re.findall(r"'([^']+)'", m.group(1)) if m else []


GATED_SOURCES = {'ai_generated': 'AI_QUESTIONS_SERVE', 'ipm_textbook': 'AI_TEXTBOOK_SERVE'}
PYQ_SOURCE = re.compile(r"(?:final|previous_year|mega_final|mse_final|past_papers|official_ipm)", re.I)


def grade_in_range(rng, g) -> bool:
    if not isinstance(rng, list):
        return True
    nums = [n for n in rng if isinstance(n, (int, float))]
    if len(nums) < 2:
        return True
    return min(nums) <= g <= max(nums)


# ── The audit ────────────────────────────────────────────────────────────────────────────────
def main() -> None:
    args = sys.argv[1:]
    bank = load_bank()
    fixes = load('src/data/questionFixes/fixes.json')
    apply_fixes(bank, fixes)
    figures = load('src/data/questionFigures/figures.json')
    fig_ids = {k for k, v in figures.items() if isinstance(v, dict) and v.get('figure')}
    step_fig_ids = {k for k, v in figures.items() if isinstance(v, dict) and v.get('stepFigures')}
    fig_ids |= diagram_ids()
    teach = load('src/data/teach/scripts.json')
    by_id = {q['id']: q for q in bank}

    S: dict = {'stores': {}, 'classes': {}, 'examples': {}}

    def ex(cls: str, item: str) -> None:
        S['examples'].setdefault(cls, [])
        if len(S['examples'][cls]) < 400:
            S['examples'][cls].append(item)

    # 1. Question bank ----------------------------------------------------------------------
    bank_flags: dict[str, set[str]] = {}
    per_grade = collections.defaultdict(lambda: collections.Counter())
    for q in bank:
        fl = check_mcq(q, q['id'] in fig_ids)
        if q['id'] in step_fig_ids and 'no_steps' in fl:
            fl.add('no_steps_but_step_figures')
        m = re.match(r"Grade (\d)", q.get('subTopic') or '')
        if m and int(m.group(1)) != q['_grade']:
            fl.add('grade_label_mismatch')
        if q['_grade'] in (4, 5) and q['id'] not in teach:
            fl.add('no_teach_script')
        bank_flags[q['id']] = fl
        served = 'gated' if q['source'] in GATED_SOURCES else 'default'
        c = per_grade[q['_grade']]
        c['rows'] += 1
        c[f'rows_{served}'] += 1
        for f in fl:
            c[f] += 1
            c[f'{f}__{served}'] += 1
            ex(f'g{q["_grade"]}_{f}', q['id'])
    S['stores']['bank'] = {g: dict(c) for g, c in sorted(per_grade.items())}

    # Sources per grade.
    src = collections.defaultdict(collections.Counter)
    for q in bank:
        src[q['_grade']]['gated:' + q['source'] if q['source'] in GATED_SOURCES else
                          ('pyq' if PYQ_SOURCE.search(q['source']) else 'other')] += 1
    S['stores']['bank_sources'] = {g: dict(c) for g, c in sorted(src.items())}

    # Filler frequency, for the report.
    hint_freq = collections.Counter(norm(h) for q in bank for h in (q.get('hints') or []))
    S['filler_hints_top'] = [[t, n] for t, n in hint_freq.most_common(60) if t and FILLER_HINT.match(t)]
    note_freq = collections.Counter(norm(v) for q in bank for v in (q.get('misconceptions') or {}).values())
    S['filler_notes_top'] = [[t, n] for t, n in note_freq.most_common(80)
                             if t and (FILLER_NOTE.match(t) or not kind_note_ok(t))][:25]
    step_freq = collections.Counter(step_text(s) for q in bank for s in (q.get('stepByStep') or []))
    S['filler_steps_top'] = [[t, n] for t, n in step_freq.most_common(200) if t and FILLER_STEP.match(t)][:25]

    # 2. Skill drills (as served per grade by src/lib/drillBand.ts) -------------------------
    drills = load('data/skill-drills.json')
    unverified = set(ts_string_list('src/data/drillUnverified.ts', 'DRILL_IDS_NOT_IN_BANK')) | set(
        ts_string_list('src/data/drillUnverified.ts', 'DRILL_IDS_KEY_DIFFERS'))
    all_drill_q = {}
    for s in drills['sessions']:
        for q in s['questions']:
            all_drill_q.setdefault(q['sourceId'], q)
    drill_flags = {sid: check_mcq(q) for sid, q in all_drill_q.items()}
    d_all = collections.Counter()
    for sid, fl in drill_flags.items():
        d_all['questions'] += 1
        for f in fl:
            d_all[f] += 1
    S['stores']['drills_all_unique'] = dict(d_all)
    d_grade = {}
    for g in range(2, 10):
        served = {}
        for s in drills['sessions']:
            if not grade_in_range(s.get('gradeRange'), g):
                continue
            for q in s['questions']:
                if q['originalGrade'] <= g + 1 and q['sourceId'] not in unverified:
                    served.setdefault(q['sourceId'], q)
        c = collections.Counter()
        for sid, q in served.items():
            c['questions'] += 1
            og = q['originalGrade']
            if og <= g - 2:
                c['two_or_more_below'] += 1
            if og == g - 1:
                c['one_below'] += 1
            if og == g + 1:
                c['one_above'] += 1
            m = re.search(r"_G(\d)_", sid)
            if m and int(m.group(1)) != og:
                c['origin_grade_mismatch'] += 1
                ex(f'drill_g{g}_origin_grade_mismatch', sid)
            b = by_id.get(sid)
            if b and b['_grade'] != og:
                c['bank_grade_differs'] += 1
            for f in drill_flags[sid]:
                c[f] += 1
                ex(f'drill_g{g}_{f}', sid)
        d_grade[g] = dict(c)
    S['stores']['drills_served'] = d_grade

    # 3. Daily challenge --------------------------------------------------------------------
    plan = load('src/data/dailyChallenge/plan.json')
    daily = {}
    for g, days in plan['grades'].items():
        ids = [i for day in days for i in day]
        uniq = set(ids)
        c = collections.Counter(ids=len(ids), unique=len(uniq))
        for i in uniq:
            q = by_id.get(i)
            if not q:
                c['missing_from_bank'] += 1
                continue
            if q['_grade'] != int(g):
                c['other_grade'] += 1
            for f in bank_flags[i]:
                c[f] += 1
                ex(f'daily_g{g}_{f}', i)
        daily[g] = dict(c)
    stored = load('data/daily-challenges.json')['challenges']
    for g, chs in stored.items():
        c = collections.Counter()
        for ch in chs:
            for q in ch['questions']:
                c['questions'] += 1
                for f in check_mcq(q):
                    if f in ('no_useful_note', 'wrong_note_praises', 'correct_note_contradicts'):
                        continue  # the daily screen shows no per-option note
                    c[f] += 1
                    ex(f'daily_stored_g{g}_{f}', q.get('sourceId', ch['challengeId']))
        daily[f'stored_{g}'] = dict(c)
    S['stores']['daily'] = daily

    # 4. Mock tests and past papers (built from the database at runtime; approximated by the
    #    bank rows a generated paper may draw: every source but ai_generated and ipm_textbook).
    mock = {}
    for g in range(2, 10):
        c = collections.Counter()
        for q in bank:
            if q['_grade'] != g or q['source'] in GATED_SOURCES:
                continue
            kind = 'pyq' if PYQ_SOURCE.search(q['source']) else 'generated'
            c[kind] += 1
            fl = bank_flags[q['id']]
            if 'no_steps' in fl:
                c[f'{kind}_no_steps'] += 1
            if 'no_steps' in fl and 'no_useful_note' in fl:
                c[f'{kind}_no_steps_no_note'] += 1
                ex(f'mock_g{g}_{kind}_no_steps_no_note', q['id'])
        mock[g] = dict(c)
    S['stores']['mock_pools'] = mock

    # 5. Worked examples --------------------------------------------------------------------
    we = load('data/worked-examples.json')['examples']
    c = collections.defaultdict(collections.Counter)
    for e in we:
        g = e.get('grade')
        k = c[g]
        k['examples'] += 1
        rs = real_steps(e.get('stepByStep'))
        if len(rs) < 2:
            k['steps_lt2'] += 1
            ex('worked_steps_lt2', e['id'])
        fa = norm((e.get('finalAnswer') or {}).get('text'))
        if not states_answer(fa + ' ' + (rs[-1] if rs else ''), e.get('correctAnswerText') or ''):
            k['final_no_answer'] += 1
            ex('worked_final_no_answer', e['id'])
        for pid in e.get('practiceQuestionIds') or []:
            b = by_id.get(pid)
            if not b:
                k['practice_link_missing'] += 1
            elif b['_grade'] != g:
                k['practice_link_other_grade'] += 1
                ex('worked_practice_other_grade', f"{e['id']}->{pid}")
        fl = check_mcq(e)
        for f in ('key_not_in_options', 'duplicate_options', 'figure_missing', 'telegraphic'):
            if f in fl:
                k[f] += 1
                ex(f'worked_{f}', e['id'])
    S['stores']['worked_examples'] = {g: dict(v) for g, v in sorted(c.items(), key=lambda x: (x[0] is None, x[0] or 0))}

    # 6. Lessons (concept lessons and their quizzes) -----------------------------------------
    topics_ts = open(os.path.join(ROOT, 'src', 'data', 'lessonTopics.ts'), encoding='utf-8').read()
    lesson_ranges = {m.group(1): [int(m.group(2)), int(m.group(3))] for m in re.finditer(
        r"id:\s*'([a-z\-]+)'.*?gradeRange:\s*\[(\d+),\s*(\d+)\]", topics_ts, re.S)}
    lessons = {}
    for slug, rng in lesson_ranges.items():
        path = os.path.join(ROOT, 'data', 'lessons', f'{slug}.json')
        if not os.path.exists(path):
            lessons[slug] = {'range': rng, 'missing_file': True}
            continue
        d = load(f'data/lessons/{slug}.json')
        k = collections.Counter()
        for lv in d.get('levels', []):
            k['levels'] += 1
            if not lv.get('lessons'):
                k['levels_no_lessons'] += 1
            if not lv.get('quiz'):
                k['levels_no_quiz'] += 1
            for qz in lv.get('quiz', []):
                k['quiz'] += 1
                if not norm(qz.get('hint')) or FILLER_HINT.match(norm(qz.get('hint'))):
                    k['quiz_no_hint'] += 1
                if not norm(qz.get('answer')):
                    k['quiz_no_answer'] += 1
                if not any(norm(qz.get(f)) for f in ('solution', 'explanation', 'why', 'steps')):
                    k['quiz_no_solution'] += 1
                if telegraphic(norm(qz.get('question'))):
                    k['quiz_telegraphic'] += 1
                    ex('lesson_quiz_telegraphic', f"{slug}:{qz.get('id')}")
        lessons[slug] = {'range': rng, **dict(k)}
    S['stores']['lessons'] = lessons

    # 7. Concept trainers -------------------------------------------------------------------
    ct_ts = open(os.path.join(ROOT, 'src', 'data', 'conceptTrainers.ts'), encoding='utf-8').read()
    trainers = {}
    for m in re.finditer(r"slug:\s*'([a-z0-9\-]+)'.*?gradeRange:\s*\[(\d+),\s*(\d+)\]", ct_ts, re.S):
        slug = m.group(1)
        d = load(f'data/concept-trainers/{slug}.json')
        k = collections.Counter()
        for mod in d.get('modules', []):
            for it in mod.get('items', []):
                k['items'] += 1
                if not norm(it.get('solution')) and not it.get('explain'):
                    k['no_solution'] += 1
                for st in it.get('steps', []):
                    k['steps'] += 1
                    if not norm(st.get('hint')):
                        k['step_no_hint'] += 1
                    ch = st.get('choices') or []
                    if sum(1 for c_ in ch if c_.get('isCorrect')) != 1:
                        k['step_not_one_correct'] += 1
                    if any(not norm(c_.get('feedback')) for c_ in ch):
                        k['choice_no_feedback'] += 1
        trainers[slug] = {'range': [int(m.group(2)), int(m.group(3))], **dict(k)}
    S['stores']['concept_trainers'] = trainers

    # 8. Flashcards -------------------------------------------------------------------------
    cards = load('data/concept_flashcards_all_grades.json')['cards']
    fc = collections.defaultdict(collections.Counter)
    backs = collections.defaultdict(collections.Counter)
    for cd in cards:
        g = cd.get('grade')
        k = fc[g]
        k['cards'] += 1
        if not norm(cd.get('back')):
            k['empty_back'] += 1
        elif norm(cd.get('back')).lower() == norm(cd.get('front')).lower():
            k['back_equals_front'] += 1
        backs[(g, cd.get('topicId'))][norm(cd.get('back')).lower()] += 1
        if FORBIDDEN_WORD.search(norm(cd.get('back'))) and not FORBIDDEN_OK.search(norm(cd.get('back'))):
            k['forbidden_word'] += 1
            ex('flashcard_forbidden_word', cd['id'])
    for (g, t), cnt in backs.items():
        dup = sum(n - 1 for b, n in cnt.items() if b and n > 1)
        if dup:
            fc[g]['duplicate_backs_same_deck'] += dup
    decks = collections.defaultdict(set)
    for cd in cards:
        decks[cd.get('grade')].add(cd.get('topicId'))
    S['stores']['flashcards'] = {g: {**dict(v), 'decks': len(decks[g])} for g, v in sorted(fc.items())}

    # 9. Stories, strategies, mistake patterns, hands-on, living, predictor ------------------
    stories = load('data/math-stories.json')['stories']
    strategies = load('data/strategy-bank.json')['strategies']
    patterns = load('data/mistake-patterns.json')['patterns']
    hands = load('src/data/handsOn/fractions.json')['lessons']
    per = {}
    for g in range(2, 10):
        per[g] = {
            'stories': sum(1 for s in stories if grade_in_range(s.get('gradeRange'), g)),
            'strategies': sum(1 for s in strategies if grade_in_range(s.get('gradeRange'), g)),
            'mistake_patterns': sum(1 for p in patterns if g in (p.get('affectedGrades') or [])),
            'hands_on': sum(1 for h in hands if g in (h.get('grades') or [])),
            'worked_examples': sum(1 for e in we if e.get('grade') == g),
            'flashcards': fc[g]['cards'] if g in fc else 0,
            'lessons': sum(1 for r in lesson_ranges.values() if r[0] <= g <= r[1]),
            'concept_trainers': sum(1 for t in trainers.values() if t['range'][0] <= g <= t['range'][1]),
            'teach_scripts': sum(1 for q in bank if q['_grade'] == g and q['id'] in teach),
            'bank_rows': sum(1 for q in bank if q['_grade'] == g),
        }
    S['stores']['per_grade_counts'] = per
    S['stores']['stories_quality'] = {
        'stories': len(stories),
        'challenge_without_answer': sum(1 for s in stories if s.get('sparkyQuestion') and not any(
            k in s for k in ('answer', 'sparkyAnswer', 'solution'))),
        'grade_range_reversed': [s['id'] for s in stories if isinstance(s.get('gradeRange'), list)
                                 and len(s['gradeRange']) == 2 and s['gradeRange'][0] > s['gradeRange'][1]],
    }
    S['stores']['teach_orphans'] = sum(1 for k in teach if k not in by_id)
    pred = load('data/ipm-predictor.json')['predictions']
    S['stores']['predictor'] = {g: {'years': p.get('yearsAnalyzed'), 'yearRange': p.get('yearRange'),
                                    'focus': len(p.get('predictedFocusAreas') or []),
                                    'always': len(p.get('alwaysAppears') or [])} for g, p in pred.items()}
    for name, rel in (('living_g5', 'src/data/livingAvailability.json'), ('living_g4', 'src/data/livingAvailabilityG4.json')):
        d = load(rel)
        S['stores'][name] = {t: v.get('served', {}) for t, v in d.get('topics', {}).items()}

    # 10. Dead ends: topic nodes with few questions ------------------------------------------
    tree = open(os.path.join(ROOT, 'src', 'data', 'topicTree.ts'), encoding='utf-8').read()
    # A row belongs to a node as src/lib/adaptive.ts decides: its own `node`, or, with no node,
    # the node's dbTopicId and subTopicKey (matchesSubTopicKey: the key at a word start).
    node_lines = re.findall(r"\{\s*id:\s*'(gr\d_[a-z0-9_]+)'[^\n]*", tree)
    node_counts = {}
    for line_id in node_lines:
        line = re.search(r"\{\s*id:\s*'" + line_id + r"'[^\n]*", tree).group(0)
        nid = line_id
        g = re.search(r"grade:\s*(\d)", line).group(1)
        db = (re.search(r"dbTopicId:\s*'([^']+)'", line) or [None, None])[1]
        key = (re.search(r"subTopicKey:\s*'([^']+)'", line) or [None, ''])[1]

        def belongs(q, nid=nid, db=db, key=key):
            if q.get('node'):
                return q['node'] == nid
            if q.get('topicId') != db:
                return False
            hay = (q.get('subTopic') or '').lower()
            return bool(re.search(r"(?:^|[^a-z0-9])" + re.escape(key.lower()), hay)) if key else True

        rows = [q for q in bank if q['_grade'] == int(g) and belongs(q)]
        node_counts[nid] = {'grade': int(g), 'all': len(rows),
                            'default': sum(1 for q in rows if q['source'] not in GATED_SOURCES),
                            'default_easy': sum(1 for q in rows if q['source'] not in GATED_SOURCES and q['difficulty'] == 'Easy'),
                            'default_medium': sum(1 for q in rows if q['source'] not in GATED_SOURCES and q['difficulty'] == 'Medium'),
                            'default_hard': sum(1 for q in rows if q['source'] not in GATED_SOURCES and q['difficulty'] == 'Hard')}
    S['stores']['nodes'] = node_counts

    # ── Output ─────────────────────────────────────────────────────────────────────────────
    if '--examples' in args:
        cls = args[args.index('--examples') + 1]
        for i in S['examples'].get(cls, []):
            print(i)
        return
    if '--json' in args:
        out = os.path.join(ROOT, 'scripts', 'audit', 'data', 'integrity_summary.json')
        slim = {k: v for k, v in S.items() if k != 'examples'}
        slim['examples'] = {k: v[:10] for k, v in S['examples'].items()}
        with open(out, 'w', encoding='utf-8') as f:
            json.dump(slim, f, ensure_ascii=False, indent=1, default=str)
        print('wrote', os.path.relpath(out, ROOT))
    print(json.dumps({k: v for k, v in S.items() if k != 'examples'}, ensure_ascii=False, indent=1, default=str))


if __name__ == '__main__':
    main()
