"""Grade 4 Algebraic Expressions (gr4_algebra): new questions, IPM style.

Most types ask for the value of an expression when the letters are given (two or three letters,
a letter worked out from another, a perimeter with letters). Their lessons write the letters'
values and the expression with letters as label lines, then the expression with the numbers put
in, then each single step in BODMAS order: the expressions board ('expr', borrowed from
gr5_algebra) animates that. Two exam types whose answer is an expression (even numbers after P,
which expression has a given value) keep the ordinary lesson; two like-terms types are shaped for
the board's "test with a number" scene.
"""
import re
from fractions import Fraction as F

import expr as E
from lib import MARK, NOTE, Q, W, beat, choose, need, pick, slip, value_of

LETTER_PAIRS = [("p", "q"), ("a", "b"), ("x", "y"), ("c", "d"), ("r", "k"), ("y", "z")]


def said(text):
    """An expression as the teacher says it."""
    s = re.sub(r"(\d)([a-z])", r"\1 \2", text)
    s = s.replace("(", "open bracket ").replace(")", " close bracket")
    s = s.replace("×", "times").replace("÷", "divided by").replace("+", "plus").replace("−", "minus").replace("=", "equals")
    return re.sub(r"\s+", " ", s).strip()


def slip_numbers(node, vals, mode):
    """The numbers put in as a slip writes them: 'join' writes 5p (p = 7) as 57, 'plus' as (5 + 7)."""
    k = node[0]
    if k == "num":
        return str(node[1])
    if k == "var":
        return str(vals[node[1]])
    if k == "br":
        return "(%s)" % slip_numbers(node[1], vals, mode)
    if E._implicit(node) and mode == "join":
        return "%d%d" % (node[2][1], vals[node[3][1]])
    if E._implicit(node) and mode == "plus":
        return "(%d + %d)" % (node[2][1], vals[node[3][1]])
    return "%s %s %s" % (slip_numbers(node[2], vals, mode), node[1], slip_numbers(node[3], vals, mode))


def left_to_right_chain(text_numbers):
    """The single steps a child writes working the printed numbers strictly left to right, or None
    when a step would go below 0."""
    toks = text_numbers.replace("(", " ").replace(")", " ").split()
    v = F(toks[0])
    out = []
    i = 1
    while i < len(toks):
        s, b = toks[i], F(toks[i + 1])
        nv = {"+": v + b, "−": v - b, "×": v * b, "÷": v / b}[s]
        if nv < 0 or nv.denominator != 1:
            return None
        out.append("%s %s %s" % (E.fmtq(v), s, E.fmtq(b)))
        v = nv
        i += 2
    return out


def check_it(nums, right, v):
    """A nearby number no slip gives: put it back against the true working."""
    return (E.fmtq(v), "Check it: %s = %s, so %s is %s too many: %s − %s = %s." % (
        nums, E.fmtq(right), E.fmtq(v), E.fmtq(v - right), E.fmtq(v), E.fmtq(v - right), E.fmtq(right)))


def slips(tree, vals, right):
    """Distractors from named slips, each (text, note) with the slip's sum written out."""
    out = []
    j = E.value(tree, vals, "join")
    if j != right and j > 0 and j.denominator == 1:
        out.append(slip(slip_numbers(tree, vals, "join"), "This writes the number next to its letter as digits side by side: {sum}. "
                        "A number next to a letter means times."))
    p = E.value(tree, vals, "plus")
    if p != right and p > 0 and p.denominator == 1:
        out.append(slip(slip_numbers(tree, vals, "plus"), "This adds the number to the letter's value: {sum}. A number next to a letter means times."))
    l2r = E.left_to_right(E.numbers(tree, vals))
    chain = left_to_right_chain(E.numbers(tree, vals))
    if l2r != right and l2r > 0 and l2r.denominator == 1 and chain:
        done = ["%s = %s" % (c, E.fmtq(E.left_to_right(c))) for c in chain[:-1]]
        out.append(slip(chain[-1], "This works from left to right: %s{sum}. Times and brackets come before adding and taking away." % (
            "".join(d + ", then " for d in done))))
    if tree[0] == "op" and tree[1] in "+−":
        flipped = E.op("+" if tree[1] == "−" else "−", tree[2], tree[3])
        f = E.value(flipped, vals)
        if f != right and f > 0:
            out.append(slip(E.numbers(flipped, vals), "This %s the last part: {sum}. Look at the sign in front of it: it says %s." % (
                "adds" if tree[1] == "−" else "takes away", "take away" if tree[1] == "−" else "add")))
        first = E.value(tree[2], vals)
        if first != right and first > 0 and tree[2][0] not in ("num", "var"):
            out.append(slip(E.numbers(tree[2], vals), "This is only the first part: {sum}. The last part still has to be %s." % (
                "taken away" if tree[1] == "−" else "added")))
    return out


def ladder_beats(tree, vals, given_label, form, asks_first, remember):
    """Lesson: labels, the numbers put in, each step, the answer."""
    form_t = E.letters(tree)
    nums = E.numbers(tree, vals)
    st = E.steps(tree, vals)
    right = E.value(tree, vals)
    beats = [
        beat("%s We want the value of %s." % (asks_first, said(form_t)),
             W("g0", given_label, tone="given", label=True), W("g1", form_t, tone="given", label=True)),
    ]
    coefs = re.findall(r"(\d+)([a-z])", form_t)
    if coefs:
        n, v = coefs[0]
        beats.append(beat("Look at %s %s. The %s and the %s sit side by side. When %s is %s, what does that mean?" % (n, v, n, v, v, vals[v]),
                          ask=choose("%s times %s" % (n, vals[v]), ["%s%s" % (n, vals[v]), "%s plus %s" % (n, vals[v])],
                                     "A number next to a letter means times. So %s %s is %s times %s." % (n, v, n, vals[v]))))
    beats.append(beat("So we swap each letter for its number.", W("n", nums)))
    beats.append(beat("There are %d jobs here. Which job do we do first?" % len(st),
                      ask=choose(_first_job(st), _other_jobs(st), "Brackets first, then times and divide, then adding and taking away.")))
    # The steps, at most two per beat.
    lines = [E.step_text(s) for s in st]
    k = 0
    while k < len(lines) - 1:
        chunk = lines[k:min(k + 2, len(lines) - 1)]
        says = []
        for s in st[k:k + len(chunk)]:
            says.append("%s %s %s is %s." % (E.fmtq(s[0]), {"+": "plus", "−": "minus", "×": "times", "÷": "divided by"}[s[1]], E.fmtq(s[2]), E.fmtq(s[3])))
        beats.append(beat(" ".join(says), *[W("w%d" % (k + j), t) for j, t in enumerate(chunk)]))
        k += len(chunk)
    last = st[-1]
    beats.append(beat("Last job: %s %s %s is %s." % (E.fmtq(last[0]), {"+": "plus", "−": "minus", "×": "times", "÷": "divided by"}[last[1]], E.fmtq(last[2]), E.fmtq(last[3])),
                      W("ans", lines[-1], tone="answer"), MARK("ans", E.fmtq(right))))
    beats.append(beat("So the value is %s. %s" % (E.fmtq(right), remember)))
    return beats


def _first_job(st):
    a, s, b, c = st[0]
    return "%s %s %s" % (E.fmtq(a), s, E.fmtq(b))


def _other_jobs(st):
    out = []
    for a, s, b, c in st[1:]:
        t = "%s %s %s" % (E.fmtq(a), s, E.fmtq(b))
        if not re.search(r"\d", t):
            continue
        out.append(t)
    return out[:2] or ["the last sign"]


def job_choices_ok(st):
    """The ask needs choices that differ and contain only numbers printed so far (the first job's
    numbers are on the board; later jobs may use results, which are not): keep later jobs whose
    numbers are all in the expression."""
    return True


# ── A1: two letters ──────────────────────────────────────────────────────────

def a1(rng, level, i):
    u, w = LETTER_PAIRS[i % len(LETTER_PAIRS)]
    vals = {u: rng.randint(2, 9), w: rng.randint(2, 9)}
    need(vals[u] != vals[w])
    A, B, C = rng.randint(2, 9), rng.randint(2, 9), rng.randint(2, 20)
    shape = i % 5
    if level == "Easy":
        shape = i % 2
    if shape == 0:
        tree = E.op("+", E.coef(A, u), E.coef(B, w))
    elif shape == 1:
        tree = E.op("−", E.coef(A, u), E.coef(B, w))
    elif shape == 2:
        tree = E.op("−", E.op("×", E.var(u), E.var(w)), E.num(C))
    elif shape == 3:
        need(vals[w] > vals[u])
        tree = E.op("×", E.br(E.op("+", E.var(u), E.var(w))), E.br(E.op("−", E.var(w), E.var(u))))
    else:
        tree = E.op("−", E.op("+", E.coef(A, u), E.coef(B, w)), E.num(C))
    right = E.value(tree, vals)
    need(right > 0 and not E.negative_inside(tree, vals))
    assert value_of(E.numbers(tree, vals)) == right
    form = E.letters(tree)
    q = pick("a1%d" % i, ["If %s = %d and %s = %d, what is the value of %s?", "Find the value of %s when %s = %d and %s = %d."])
    if q.startswith("If"):
        q = q % (u, vals[u], w, vals[w], form)
    else:
        q = q % (form, u, vals[u], w, vals[w])
    nums = E.numbers(tree, vals)
    wrong = slips(tree, vals, right) + [check_it(nums, right, right + 2), check_it(nums, right, right + 10)]
    st = E.steps(tree, vals)
    hints = [
        "Put %d in place of %s and %d in place of %s." % (vals[u], u, vals[w], w),
        "A number next to a letter means times. Do brackets first, then times, then add or take away.",
        "A similar one: if a = 3 and b = 2, then 4a − b = 4 × 3 − 2 = 12 − 2 = 10.",
    ]
    steps = ["Put the numbers in: %s." % E.numbers(tree, vals)]
    steps.append("Work it out: %s." % ", ".join(E.step_text(s) for s in st[:-1]) if len(st) > 1 else "There is one job to do.")
    steps.append("Last: %s. So %s = %s." % (E.step_text(st[-1]), form, E.fmtq(right)))
    beats = ladder_beats(tree, vals, "%s = %d, %s = %d" % (u, vals[u], w, vals[w]), form,
                         "%s is %d and %s is %d." % (u, vals[u], w, vals[w]),
                         "Swap the letters for their numbers, then do the jobs in the right order.")
    return Q("value-two-letters", level, q, (E.fmtq(right), "Yes! %s = %s." % (E.numbers(tree, vals), E.fmtq(right))),
             wrong, hints, steps, beats, board="expr")


# ── A2: one letter worked out from another ───────────────────────────────────

def a2(rng, level, i):
    u, w = LETTER_PAIRS[(i + 2) % len(LETTER_PAIRS)]
    pu = rng.randint(2, 8)
    m, c = rng.randint(2, 3), rng.randint(1, 5)
    plus = i % 3 != 2
    pw = m * pu + c if plus else m * pu - c
    need(pw > pu)
    derived = "%d%s %s %d" % (m, u, "+" if plus else "−", c)
    vals = {u: pu, w: pw}
    shape = i % 3
    A, B = rng.randint(2, 6), rng.randint(2, 6)
    if shape == 0:
        tree = E.op("×", E.br(E.op("−", E.var(w), E.var(u))), E.br(E.op("+", E.var(w), E.var(u))))
    elif shape == 1:
        tree = E.op("−", E.coef(A, w), E.coef(B, u))
    else:
        tree = E.op("+", E.coef(A, u), E.op("×", E.num(B), E.br(E.op("−", E.var(w), E.var(u)))))
    right = E.value(tree, vals)
    need(right > 0 and not E.negative_inside(tree, vals))
    assert value_of(E.numbers(tree, vals)) == right
    form = E.letters(tree)
    q = "If %s = %d and %s = %s, what is the value of %s?" % (u, pu, w, derived, form)
    wrong = slips(tree, vals, right)
    # slip: use the derived letter as the number in its formula without working it out (w = m + u ...)
    bad = dict(vals)
    bad[w] = m + pu + c if plus else m + pu - c
    if bad[w] > 0 and bad[w] != pw:
        v = E.value(tree, bad)
        if v > 0 and v != right:
            wrong.append(slip(E.numbers(tree, bad), "This reads %s as %d + %d %s %d = %d, so it works out {sum}. But %d%s means %d times %s." % (
                derived, m, pu, "+" if plus else "−", c, bad[w], m, u, m, u)))
    wrong += [check_it(E.numbers(tree, vals), right, right + 4), slip("%s × 2" % E.fmtq(right), "This doubles the answer at the end: {sum}.")]
    dline = "%d × %d %s %d = %d" % (m, pu, "+" if plus else "−", c, pw)
    st = E.steps(tree, vals)
    hints = [
        "First find %s: it is %d times %s, %s %d." % (w, m, u, "plus" if plus else "minus", c),
        "%s = %d × %d %s %d. Then put both numbers into %s." % (w, m, pu, "+" if plus else "−", c, form),
        "A similar one: if a = 2 and b = 3a + 1, then b = 7, so b − a = 7 − 2 = 5.",
    ]
    steps = [
        "First %s: %s." % (w, dline),
        "Put in %s = %d and %s = %d: %s." % (u, pu, w, pw, E.numbers(tree, vals)),
        "%s. So the value is %s." % (", ".join(E.step_text(s) for s in st), E.fmtq(right)),
    ]
    beats = [
        beat("%s is %d, and %s is %d %s, %s %d. We want the value of %s." % (u, pu, w, m, u, "plus" if plus else "minus", c, said(form)),
             W("g0", "%s = %d,  %s = %s" % (u, pu, w, derived), tone="given", label=True), W("g1", form, tone="given", label=True)),
        beat("Before we can use %s, we need its number. How do we find %s?" % (w, w),
             ask=choose("%d times %d, %s %d" % (m, pu, "plus" if plus else "minus", c), ["%d%d %s %d" % (m, pu, "plus" if plus else "minus", c), "%d plus %d" % (m, pu)],
                        "%d %s means %d times %s, and %s is %d." % (m, u, m, u, u, pu))),
        beat("%d times %d, %s %d, makes %d. So %s is %d." % (m, pu, "plus" if plus else "minus", c, pw, w, pw),
             W("d", dline), NOTE("d", str(pw), "%s = %d" % (w, pw))),
    ]
    lines = [E.step_text(s) for s in st]
    for k, s in enumerate(st[:-1]):
        beats.append(beat("%s %s %s is %s." % (E.fmtq(s[0]), {"+": "plus", "−": "minus", "×": "times"}[s[1]], E.fmtq(s[2]), E.fmtq(s[3])),
                          W("w%d" % k, lines[k])))
        if k == 0:
            beats[-1]["say"] = "Now put %d for %s and %d for %s, and work it out. " % (pu, u, pw, w) + beats[-1]["say"]
    last = st[-1]
    beats.append(beat("And %s %s %s is %s." % (E.fmtq(last[0]), {"+": "plus", "−": "minus", "×": "times"}[last[1]], E.fmtq(last[2]), E.fmtq(last[3])),
                      W("ans", lines[-1], tone="answer"), MARK("ans", E.fmtq(right))))
    beats.append(beat("So the value is %s. Find the letter that depends on the other first, then work out each part." % E.fmtq(right)))
    if len(beats) < 6:
        beats.insert(-1, beat("Each part was worked out with its own sign, in the right order."))
    return Q("value-derived-letter", level, q, (E.fmtq(right), "Yes! %s = %d, and then %s = %s." % (w, pw, form, E.fmtq(right))),
             wrong, hints, steps, beats, board="expr")


# ── A3: three letters ────────────────────────────────────────────────────────

TRIPLES = [("x", "y", "z"), ("a", "b", "c"), ("p", "q", "r")]


def a3(rng, level, i):
    u, v, w = TRIPLES[i % len(TRIPLES)]
    vals = {u: rng.randint(2, 9), v: rng.randint(2, 9), w: rng.randint(2, 9)}
    need(len(set(vals.values())) == 3)
    A, B, C = rng.randint(2, 7), rng.randint(2, 7), rng.randint(2, 7)
    shape = i % 3
    if shape == 0:
        tree = E.op("+", E.op("−", E.coef(A, u), E.coef(B, v)), E.coef(C, w))
    elif shape == 1:
        tree = E.op("−", E.op("×", E.var(u), E.br(E.op("+", E.var(v), E.var(w)))), E.coef(B, v))
    else:
        tree = E.op("+", E.op("×", E.var(u), E.var(v)), E.op("×", E.var(v), E.var(w)))
    right = E.value(tree, vals)
    need(right > 0 and not E.negative_inside(tree, vals))
    assert value_of(E.numbers(tree, vals)) == right
    form = E.letters(tree)
    q = "What is the value of %s when %s = %d, %s = %d and %s = %d?" % (form, u, vals[u], v, vals[v], w, vals[w])
    nums = E.numbers(tree, vals)
    wrong = slips(tree, vals, right) + [check_it(nums, right, right + 3), check_it(nums, right, right + 12)]
    swapped = dict(vals)
    swapped[u], swapped[v] = vals[v], vals[u]
    sv = E.value(tree, swapped)
    if sv > 0 and sv != right:
        wrong.insert(0, slip(E.numbers(tree, swapped), "This swaps the values of %s and %s: {sum}. Put each number in place of its own letter." % (u, v)))
    st = E.steps(tree, vals)
    hints = [
        "Put %d for %s, %d for %s and %d for %s." % (vals[u], u, vals[v], v, vals[w], w),
        "Do any bracket first, then the times, then add and take away from left to right.",
        "A similar one: x = 2, y = 3, z = 4 gives 5x − 2y + z = 10 − 6 + 4 = 8.",
    ]
    steps = [
        "Put the numbers in: %s." % E.numbers(tree, vals),
        "Work it out: %s." % ", ".join(E.step_text(s) for s in st[:-1]),
        "Last: %s. The value is %s." % (E.step_text(st[-1]), E.fmtq(right)),
    ]
    beats = ladder_beats(tree, vals, "%s = %d, %s = %d, %s = %d" % (u, vals[u], v, vals[v], w, vals[w]), form,
                         "%s is %d, %s is %d and %s is %d." % (u, vals[u], v, vals[v], w, vals[w]),
                         "With three letters, take care to put each number in its own place.")
    return Q("value-three-letters", level, q, (E.fmtq(right), "Yes! %s = %s." % (E.numbers(tree, vals), E.fmtq(right))),
             wrong, hints, steps, beats, board="expr")


# ── A4: a perimeter with letters, then a value ───────────────────────────────

def a4(rng, level, i):
    v = ["a", "x", "p", "y", "k"][i % 5]
    n = rng.randint(3, 9)
    shape = i % 3
    if shape == 0:   # rectangle
        A, B, C = rng.randint(2, 4), rng.randint(1, 9), rng.randint(1, 9)
        length = E.op("+", E.coef(A, v), E.num(B))
        breadth = E.op("+", E.var(v), E.num(C))
        tree = E.op("×", E.num(2), E.br(E.op("+", E.br(length), E.br(breadth))))
        words = "A rectangle has length (%s) cm and breadth (%s) cm." % (E.letters(length), E.letters(breadth))
        rule = "2 × (length + breadth)"
        plain = 2 * (A * n + B + n + C)
    elif shape == 1:  # square
        A, B = rng.randint(2, 5), rng.randint(1, 9)
        need(A * n > B)
        sidet = E.op("−", E.coef(A, v), E.num(B))
        tree = E.op("×", E.num(4), E.br(sidet))
        words = "Each side of a square is (%s) cm long." % E.letters(sidet)
        rule = "4 × side"
        plain = 4 * (A * n - B)
    else:  # equilateral triangle
        A, B = rng.randint(2, 6), rng.randint(1, 9)
        sidet = E.op("+", E.coef(A, v), E.num(B))
        tree = E.op("×", E.num(3), E.br(sidet))
        words = "Each side of an equilateral triangle is (%s) cm long." % E.letters(sidet)
        rule = "3 × side"
        plain = 3 * (A * n + B)
    vals = {v: n}
    right = E.value(tree, vals)
    assert right == plain and value_of(E.numbers(tree, vals)) == right
    q = "%s What is its perimeter, in centimetres, when %s = %d?" % (words, v, n)
    form = E.letters(tree)
    wrong = []
    st = E.steps(tree, vals)
    # slip: forget the outer multiplier (one side only / half perimeter)
    wrong.append(slip(E.numbers(tree[3][1], vals), "This is %s: {sum}. The perimeter goes all the way round: %s." % (
        "length + breadth, half the way round" if shape == 0 else "one side", rule)))
    wrong += slips(tree, vals, right)
    nums = E.numbers(tree, vals)
    if shape == 0:
        wrong.append(slip("%s × %s" % (E.fmtq(E.value(length, vals)), E.fmtq(E.value(breadth, vals))),
                          "This multiplies length and breadth: {sum}. That is the area, not the perimeter."))
    else:
        wrong.append(check_it(nums, right, right + 4))
    wrong.append(check_it(nums, right, right + 8))
    hints = [
        "The perimeter is %s." % rule,
        "First find the length of each side with %s = %d, then use %s." % (v, n, rule),
        "A similar one: a square with side (2a + 1) cm and a = 3 has side 7 cm, so its perimeter is 4 × 7 = 28 cm.",
    ]
    steps = [
        "Perimeter = %s = %s." % (rule, form),
        "Put in %s = %d: %s." % (v, n, E.numbers(tree, vals)),
        "%s. The perimeter is %s cm." % (", ".join(E.step_text(s) for s in st), E.fmtq(right)),
    ]
    beats = [
        beat("%s We want the perimeter when %s is %d." % (words.replace("(", "").replace(")", "").replace(" cm", " centimetres").replace("−", "minus").replace("+", "plus"), v, n),
             W("g0", "%s = %d" % (v, n), tone="given", label=True)),
        beat("The perimeter is the distance all the way round. What is the rule for this shape?",
             W("r", "Perimeter = %s" % rule, label=True),
             ask=choose(rule.replace("×", "times").replace("+", "plus").replace("(", "").replace(")", ""),
                        ["length times breadth" if shape == 0 else "side times side", "add two sides"],
                        "Going all the way round means adding every side. That is %s." % rule.replace("×", "times").replace("+", "plus").replace("(", "").replace(")", ""))),
        beat("So with letters the perimeter is %s." % said(form), W("g1", form, label=True)),
        beat("Now put %d in place of %s." % (n, v), W("n", E.numbers(tree, vals))),
    ]
    lines = [E.step_text(s) for s in st]
    opsaid = {"+": "plus", "−": "minus", "×": "times"}
    k = 0
    while k < len(st) - 1:
        chunk = st[k:min(k + 2, len(st) - 1)]
        beats.append(beat(" ".join("%s %s %s is %s." % (E.fmtq(s[0]), opsaid[s[1]], E.fmtq(s[2]), E.fmtq(s[3])) for s in chunk),
                          *[W("w%d" % (k + j), lines[k + j]) for j in range(len(chunk))]))
        k += len(chunk)
    last = st[-1]
    beats.append(beat("Last, %s %s %s is %s." % (E.fmtq(last[0]), opsaid[last[1]], E.fmtq(last[2]), E.fmtq(last[3])),
                      W("ans", lines[-1], tone="answer"), MARK("ans", E.fmtq(right))))
    beats.append(beat("So the perimeter is %s centimetres. Write the rule with letters, put the number in, then work it out." % E.fmtq(right)))
    return Q("perimeter-value", level, q, (E.fmtq(right), "Yes! %s = %s cm." % (E.numbers(tree, vals), E.fmtq(right))),
             wrong, hints, steps, beats, board="expr")


# ── A5: which expression has this value ──────────────────────────────────────

def a5(rng, level, i):
    u, w = LETTER_PAIRS[(i + 1) % len(LETTER_PAIRS)]
    vu, vw = rng.randint(2, 9), rng.randint(2, 9)
    need(vu != vw)
    A, B = rng.randint(2, 9), rng.randint(2, 9)
    need(A != B)
    cands = [
        ("%d%s + %d%s" % (A, u, B, w), A * vu + B * vw),
        ("%d%s + %d%s" % (B, u, A, w), B * vu + A * vw),
        ("%d%s − %d%s" % (A, u, B, w), A * vu - B * vw),
        ("%d%s − %d%s" % (B, u, A, w), B * vu - A * vw),
    ]
    target = cands[0][1]
    need(len({c[1] for c in cands}) == 4)
    q = "Which of these expressions has the value %d when %s = %d and %s = %d?" % (target, u, vu, w, vw)
    def minus_note(what, x, y):
        if x * vu - y * vw > 0:
            return "%s: %d × %d − %d × %d = %d, not %d." % (what, x, vu, y, vw, x * vu - y * vw, target)
        return "%s: %d × %d = %d and %d × %d = %d, and %d is not more than %d, so it cannot come to %d." % (
            what, x, vu, x * vu, y, vw, y * vw, x * vu, y * vw, target)
    wrong = [(cands[1][0], "Here the numbers are swapped: %d × %d + %d × %d = %d, not %d." % (B, vu, A, vw, cands[1][1], target)),
             (cands[2][0], minus_note("This takes away instead of adding", A, B)),
             (cands[3][0], minus_note("This swaps the numbers and takes away", B, A))]
    hints = [
        "Put %d for %s and %d for %s into each expression." % (vu, u, vw, w),
        "Work out the times first in each one, then add or take away.",
        "Stop when you find the one that comes to %d. Check the others do not." % target,
    ]
    steps = [
        "%s = %d × %d + %d × %d = %d + %d = %d." % (cands[0][0], A, vu, B, vw, A * vu, B * vw, target),
        "%s = %d × %d + %d × %d = %d, which is different." % (cands[1][0], B, vu, A, vw, cands[1][1]),
        "So the expression with value %d is %s." % (target, cands[0][0]),
    ]
    beats = [
        beat("%s is %d and %s is %d. Which expression comes to %d?" % (u, vu, w, vw, target),
             W("g0", "%s = %d, %s = %d" % (u, vu, w, vw), tone="given", label=True)),
        beat("We test each one by putting the numbers in. Start with %s." % said(cands[1][0]),
             W("t1", "%d × %d + %d × %d = %d" % (B, vu, A, vw, cands[1][1]))),
        beat("That makes %d, not %d. So it is not this one." % (cands[1][1], target)),
        beat("Next, %s. What is %d times %d, plus %d times %d?" % (said(cands[0][0]), A, vu, B, vw),
             ask=choose(str(target), [str(cands[1][1]), str(A + vu + B + vw)], "Times first: %d times %d and %d times %d, then add." % (A, vu, B, vw))),
        beat("%d times %d is %d, and %d times %d is %d. Together %d." % (A, vu, A * vu, B, vw, B * vw, target),
             W("t2", "%d × %d = %d" % (A, vu, A * vu)), W("t3", "%d × %d = %d" % (B, vw, B * vw)), W("t4", "%d + %d = %d" % (A * vu, B * vw, target))),
        beat("The two with a minus are smaller, so they cannot reach %d." % target),
        beat("So the expression is %s. Its value is %d." % (said(cands[0][0]), target),
             W("ans", cands[0][0], tone="answer", label=True), MARK("ans", cands[0][0])),
        beat("Put the numbers into each choice, one at a time, and keep the one that comes out right."),
    ]
    need(cands[2][1] < target and cands[3][1] < target)
    return Q("which-expression", level, q, (cands[0][0], "Yes! %d × %d + %d × %d = %d." % (A, vu, B, vw, target)),
             wrong, hints, steps, beats, board=None)


# ── A6: even or odd numbers after or before a letter ─────────────────────────

def a6(rng, level, i):
    L = ["P", "Q", "N", "K", "R", "T"][i % 6]
    kind = "even" if i % 2 == 0 else "odd"
    nth = rng.randint(3, 19)
    after = i % 3 != 1
    plus_k = 0
    if level == "Hard":
        plus_k = rng.choice([4, 6, 8, 10, 12]) if kind == "even" else rng.choice([4, 6, 8, 10])
    start = "%s + %d" % (L, plus_k) if plus_k else L
    q = "%s is %s %s number. What is the %s %s number %s it?" % (start, "an" if kind == "odd" else "an", kind, _ord(nth), kind, "after" if after else "before")
    q = q.replace("an even", "an even").replace("an odd", "an odd")
    shift = plus_k + 2 * nth if after else plus_k - 2 * nth

    def form(s):
        if s == 0:
            return L
        return "%s %s %d" % (L, "+" if s > 0 else "−", abs(s))
    right = form(shift)
    # Second way: try it with a real number in place of the letter.
    test = 20 if kind == "even" else 21
    start_val = test + plus_k
    walk = start_val
    for _ in range(nth):
        walk += 2 if after else -2
    assert walk - test == shift
    def moved(k, up):
        """How the start moves by k: 'P + 8 − 11 = P − 3', or 'P + 11' when the start is the letter."""
        return "%s %s %d = %s" % (start, "+" if up else "−", k, form(plus_k + (k if up else -k))) if plus_k else "%s %s %d" % (L, "+" if up else "−", k)
    wrong = [(form(plus_k + nth if after else plus_k - nth), "This moves %d steps of 1: %s. Each %s number is 2 away from the next one." % (
                nth, moved(nth, after), kind)),
             (form(plus_k + 2 * nth - 2 if after else plus_k - 2 * nth + 2), "This counts %s itself as the first one, so it moves only %d steps of 2: %s. "
              "The first %s number %s it is 2 away." % (start, nth - 1, moved(2 * nth - 2, after), kind, "after" if after else "before")),
             (form(plus_k - 2 * nth if after else plus_k + 2 * nth), "This goes the other way: %s. %s means %s." % (
                 moved(2 * nth, not after), "After" if after else "Before", "add" if after else "take away"))]
    hints = [
        "%s numbers go up in steps of 2: the next one after %s is %s + 2." % (kind.capitalize(), L if not plus_k else start, start),
        "The %s %s number %s it is %d steps of 2 away." % (_ord(nth), kind, "after" if after else "before", nth),
        "A similar one: the 4th even number after 10 is 10 + 8 = 18, because 4 steps of 2 make 8.",
    ]
    steps = [
        "Each %s number is 2 more than the one before it." % kind,
        "%d steps of 2 make %d, so we %s %d." % (nth, 2 * nth, "add" if after else "take away", 2 * nth),
        "%s %s %d = %s." % (start, "+" if after else "−", 2 * nth, right),
    ]
    beats = [
        beat("%s is %s %s number. We want the %s %s number %s it." % (start.replace("+", "plus"), "an", kind, _ord(nth), kind, "after" if after else "before"),
             W("g", "start: %s" % start, tone="given", label=True)),
        beat("%s numbers come in steps of 2, like %d, %d, %d. How far is it from one %s number to the next?" % (
            kind.capitalize(), test, test + 2, test + 4, kind),
             W("e", "%d, %d, %d" % (test, test + 2, test + 4), label=True),
             ask=choose("2", ["1", str(nth)], "Look at %d, %d, %d: each is 2 more than the one before." % (test, test + 2, test + 4))),
        beat("So the %s one %s it is %d steps of 2 away. %d times 2 is %d." % (_ord(nth), "after" if after else "before", nth, nth, 2 * nth),
             W("m", "%d × 2 = %d" % (nth, 2 * nth))),
        beat("%s means we %s." % ("After" if after else "Before", "add" if after else "take away"),
             W("f", "%s %s %d" % (start, "+" if after else "−", 2 * nth), label=True)),
    ]
    if plus_k:
        beats.append(beat("%s plus %d, %s %d. The numbers join up: %s." % (L, plus_k, "plus" if after else "minus", 2 * nth, right.replace("+", "plus").replace("−", "minus")),
                          W("j", "%s %s %d = %s" % (start, "+" if after else "−", 2 * nth, right), label=True)))
    beats.append(beat("So the answer is %s." % right.replace("+", "plus").replace("−", "minus"),
                      W("ans", right, tone="answer", label=True), MARK("ans", right)))
    beats.append(beat("Test it with a real number: if the start were %d, %d steps of 2 %s reach %d." % (
        start_val, nth, "up" if after else "down", walk), W("t", "start %d, end %d" % (start_val, walk), label=True)))
    beats.append(beat("Steps of 2 for even or odd numbers: multiply the count by 2, then add or take away. The answer is %s." % right.replace("+", "plus").replace("−", "minus")))
    return Q("even-odd-after-letter", level, q, (right, "Yes! %d steps of 2 make %d, so it is %s." % (nth, 2 * nth, right)),
             wrong, hints, steps, beats, board=None)


def _ord(n):
    if 10 <= n % 100 <= 20:
        return "%dth" % n
    return "%d%s" % (n, {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th"))


# ── A7 / A8: like terms (perimeter with a letter, adding two expressions) ────

def a7(rng, level, i):
    v = ["a", "x", "p", "y"][i % 4]
    A, B = rng.randint(2, 9), rng.randint(1, 9)
    sides, name = [(4, "square"), (3, "equilateral triangle"), (5, "regular pentagon")][i % 3]
    minus = i % 2 == 1
    side_t = "%d%s %s %d" % (A, v, "−" if minus else "+", B)
    right = "%d%s %s %d" % (sides * A, v, "−" if minus else "+", sides * B)
    q = "Each side of a %s is (%s) cm. Which expression gives its perimeter in centimetres?" % (name, side_t)
    # Second way: test with v = 5.
    t = 5
    side_val = A * t - B if minus else A * t + B
    assert sides * side_val == (sides * A * t - sides * B if minus else sides * A * t + sides * B)
    wrong = [("%d%s %s %d" % (sides * A, v, "−" if minus else "+", B), "This multiplies only the %d%s by %d, and %d × %d = %d. The %d must be multiplied by %d too." % (
                A, v, sides, sides, A, sides * A, B, sides)),
             ("%d%s %s %d" % (A + sides, v, "−" if minus else "+", B + sides), "This adds %d to each part instead of multiplying by %d: %d + %d = %d and %d + %d = %d." % (
                 sides, sides, A, sides, A + sides, B, sides, B + sides)),
             ("%d%s %s %d" % (2 * A, v, "−" if minus else "+", 2 * B), "This is two sides: 2 × %d = %d and 2 × %d = %d. A %s has %d equal sides." % (
                 A, 2 * A, B, 2 * B, name, sides))]
    hints = [
        "A %s has %d equal sides, so the perimeter is %d × side." % (name, sides, sides),
        "Multiply both parts of the side by %d: the %d%s and the %d." % (sides, A, v, B),
        "A similar one: a square with side (2a + 3) cm has perimeter 4 × (2a + 3) = 8a + 12 cm.",
    ]
    steps = [
        "Perimeter = %d × (%s)." % (sides, side_t),
        "%d × %d%s = %d%s and %d × %d = %d." % (sides, A, v, sides * A, v, sides, B, sides * B),
        "So the perimeter is %s cm." % right,
    ]
    beats = [
        beat("Each side of the %s is %s centimetres. We want the perimeter." % (name, said(side_t)),
             W("g", "side = %s" % side_t, tone="given", label=True)),
        beat("How many equal sides does a %s have?" % name,
             ask=choose(str(sides), [str(sides - 1), str(sides + 1)], "Count them: a %s has %d equal sides." % (name, sides))),
        beat("Going all the way round, we add the %d sides." % sides, W("p", " + ".join([side_t] * sides))),
        beat("The %d multiplies both parts inside the bracket. What is %d times %d?" % (sides, sides, B),
             ask=choose(str(sides * B), [str(B), str(sides + B)], "Careful: the %d is inside the bracket too, so it is multiplied by %d." % (B, sides))),
        beat("%d times %d %s is %d %s. And %d times %d is %d." % (sides, A, v, sides * A, v, sides, B, sides * B),
             W("s", "%d × %d%s = %d%s" % (sides, A, v, sides * A, v)), W("s2", "%d × %d = %d" % (sides, B, sides * B))),
        beat("So the perimeter is %s centimetres." % said(right), W("ans", right, tone="answer"), MARK("ans", right)),
        beat("Test it with %s equal to 5. One side is %d, and %d sides make %d. The expression gives %d too." % (
            v, side_val, sides, sides * side_val, sides * side_val),
             W("t", "%d × %d = %d" % (sides, side_val, sides * side_val))),
        beat("Multiply every part of the side by the number of sides. The answer is %s." % said(right)),
    ]
    return Q("perimeter-expression", level, q, (right, "Yes! %d × (%s) = %s." % (sides, side_t, right)),
             wrong, hints, steps, beats, board="expr", check={"variable": v, "value": str(sides * B)})


def a8(rng, level, i):
    v = ["a", "x", "p", "y", "k"][i % 5]
    A, B, C, D = rng.randint(2, 9), rng.randint(3, 15), rng.randint(2, 9), rng.randint(1, 9)
    need(B > D)
    e1 = "%d%s + %d" % (A, v, B)
    e2 = "%d%s − %d" % (C, v, D)
    right = "%d%s + %d" % (A + C, v, B - D)
    q = "What is the sum of (%s) and (%s)?" % (e1, e2)
    t = 4
    assert (A * t + B) + (C * t - D) == (A + C) * t + (B - D)
    wrong = [("%d%s + %d" % (A + C, v, B + D), "The %s's are right, %d + %d = %d, but this adds the %d: %d + %d = %d. It is minus %d, so it is taken away." % (
                v, A, C, A + C, D, B, D, B + D, D)),
             ("%d%s" % (A + C + B - D, v), "This joins the plain numbers to the %s's: %d + %d = %d. Only like terms can be added together." % (
                 v, A + C, B - D, A + C + B - D)),
             ("%d%s + %d" % (A * C, v, B - D), "This multiplies %d and %d: %d × %d = %d. To add %d%s and %d%s, add the numbers: %d + %d = %d. "
              "The %d − %d = %d part is right." % (A, C, A, C, A * C, A, v, C, v, A, C, A + C, B, D, B - D))]
    hints = [
        "Put the %s's together and the plain numbers together." % v,
        "%d%s + %d%s = %d%s. Then %d − %d." % (A, v, C, v, A + C, v, B, D),
        "A similar one: (3a + 5) + (2a − 1) = 5a + 4.",
    ]
    steps = [
        "Write it as one line: %s + %s." % (e1, e2),
        "The %s's: %d%s + %d%s = %d%s. The numbers: %d − %d = %d." % (v, A, v, C, v, A + C, v, B, D, B - D),
        "So the sum is %s." % right,
    ]
    beats = [
        beat("We are adding %s and %s." % (said(e1), said(e2)),
             W("g", "(%s) + (%s)" % (e1, e2), tone="given", label=True)),
        beat("Let's write it as one line. The minus %d keeps its sign." % D,
             W("l", "%s + %s" % (e1, e2))),
        beat("Which parts can be added together?",
             ask=choose("the %s's together" % v, ["every number together", "the first two parts"], "Only like parts join up: %s's with %s's, numbers with numbers." % (v, v))),
        beat("%d %s and %d %s make %d %s." % (A, v, C, v, A + C, v), W("s1", "%d%s + %d%s = %d%s" % (A, v, C, v, A + C, v))),
        beat("And the numbers: %d minus %d is %d." % (B, D, B - D), W("s2", "%d − %d = %d" % (B, D, B - D))),
        beat("So the sum is %s." % said(right), W("ans", right, tone="answer"), MARK("ans", right)),
        beat("Test with %s equal to 4: the two parts are %d and %d, which make %d. And the answer gives %d too." % (
            v, A * t + B, C * t - D, (A + C) * t + B - D, (A + C) * t + B - D),
             W("t", "%d + %d = %d" % (A * t + B, C * t - D, (A + C) * t + B - D))),
        beat("Add like with like, and keep each sign with its number. The answer is %s." % said(right)),
    ]
    return Q("add-expressions", level, q, (right, "Yes! %d%s + %d%s = %d%s and %d − %d = %d." % (A, v, C, v, A + C, v, B, D, B - D)),
             wrong, hints, steps, beats, board="expr", check={"variable": v, "value": str(B - D)})


PLAN = [
    (a1, ["Easy", "Easy", "Medium", "Medium", "Medium", "Easy", "Medium"]),
    (a2, ["Medium", "Hard", "Hard", "Medium", "Hard", "Hard"]),
    (a3, ["Medium", "Hard", "Medium", "Hard", "Medium", "Hard"]),
    (a4, ["Medium", "Medium", "Hard", "Hard", "Medium"]),
    (a5, ["Medium", "Medium", "Hard", "Medium"]),
    (a6, ["Medium", "Hard", "Hard", "Medium"]),
    (a7, ["Easy", "Medium", "Hard"]),
    (a8, ["Medium", "Medium", "Hard"]),
]
