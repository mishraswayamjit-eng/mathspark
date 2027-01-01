"""Bank questions held back from every child until a person resolves them.

    python -X utf8 scripts/audit/held_back.py           # writes src/data/heldBackQuestions.json
    python -X utf8 scripts/audit/held_back.py --check   # fails when the file is out of date

A row is held back when what it teaches cannot be trusted (design/INTEGRITY-AUDIT.md):

  contradicts       its notes or steps disagree with its keyed answer: a wrong option's note
                    praises it, or a step or hint names another letter as the answer. Which is right is not known (audit B3).
  duplicateOptions  two options say the same thing, so a child can pick the keyed text and be
                    marked as missing (audit B4). Also a key that is not among the options, or an
                    empty option.

No key is changed here and none is guessed: a person re-derives the key (or rewrites the option
in src/data/questionFixes/fixes.json), and the row leaves the list on the next run.

The rules are the audit's (scripts/audit/content_integrity.py: check_mcq), applied to the bank
with the fix overlay laid on top, which is what a child would see. The one list is read by
practice serving (src/lib/db.ts USABLE_QUESTION_FILTER), the drills (src/lib/drillBand.ts), the
stored daily copies (src/app/api/daily-challenge-data), the daily plan (scripts/daily/build.py)
and mock pools (they use USABLE_QUESTION_FILTER). src/lib/__tests__/heldBack.test.ts works the
list out again and fails when it differs.
"""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import content_integrity as ci  # noqa: E402

OUT = os.path.join(ci.ROOT, 'src', 'data', 'heldBackQuestions.json')
# The audit's `correct_note_contradicts` is left out: the key's own note is never shown after a
# miss, and it fires on questions that ask for "the incorrect statement".
CONTRADICTS = {'names_other_letter', 'wrong_note_praises'}
BAD_OPTIONS = {'duplicate_options', 'key_not_in_options', 'empty_option'}


def held_back() -> dict[str, dict[str, object]]:
    bank = ci.load_bank()
    ci.apply_fixes(bank, ci.load('src/data/questionFixes/fixes.json'))
    out: dict[str, dict[str, object]] = {}
    for q in bank:
        flags = ci.check_mcq(q)
        reasons = []
        if flags & CONTRADICTS:
            reasons.append('contradicts')
        if flags & BAD_OPTIONS:
            reasons.append('duplicateOptions')
        if reasons:
            out[q['id']] = {'grade': q['_grade'], 'key': ci.norm(q.get('correctAnswer')).upper(), 'reasons': reasons}
    return dict(sorted(out.items()))


def render(rows: dict[str, dict[str, object]]) -> str:
    doc = {
        '_about': 'Written by scripts/audit/held_back.py. Never served to a child until a person resolves '
                  'them (re-derive the key, or reword the option in fixes.json); no key is changed here. '
                  'Do not edit by hand.',
        'questions': rows,
    }
    return json.dumps(doc, indent=1, ensure_ascii=False) + '\n'


def main() -> None:
    text = render(held_back())
    if '--check' in sys.argv[1:]:
        try:
            with open(OUT, encoding='utf-8') as f:
                current = f.read()
        except FileNotFoundError:
            current = ''
        if current != text:
            print('src/data/heldBackQuestions.json is out of date: run python -X utf8 scripts/audit/held_back.py')
            sys.exit(1)
        print('held-back list is up to date')
        return
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    rows = json.loads(text)['questions']
    print(f'{len(rows)} held back -> {os.path.relpath(OUT, ci.ROOT)}')
    for qid, r in rows.items():
        print(f"  G{r['grade']} {qid} key {r['key']} {','.join(r['reasons'])}")


if __name__ == '__main__':
    main()
