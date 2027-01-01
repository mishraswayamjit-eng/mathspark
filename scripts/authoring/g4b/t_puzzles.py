"""Grade 4 Puzzles & Magic Squares (gr4_puzzles): new questions, IPM style.

The types are the puzzle families Grade 4 papers keep returning to: signs for the boxes, magic
squares, a grid whose columns follow one rule, queues, two groups that overlap, working
backwards, handshakes and matches, and counting squares in a grid. Each lesson ends on one line
of arithmetic with two or more steps that comes to the answer, so the expressions board can work
it out (or, for signs, the line with the signs put in).
"""
import itertools
from fractions import Fraction as F

from lib import MARK, Q, STRIKE, W, beat, choose, need, ordinal, pick, slip, speak, wslip

NAMES = ["Riya", "Arjun", "Meera", "Kabir", "Isha", "Dev", "Anaya", "Rohan", "Sara", "Vihaan", "Tara", "Aarav"]
SAY_OP = {"+": "plus", "−": "minus", "×": "times", "÷": "divided by"}
SIGN_WORD = {"+": "plus", "−": "minus", "×": "times", "÷": "divide"}


# ── Arithmetic on token lists, in the proper order ──────────────────────────

def apply(a, op, b):
    if op == "+":
        return a + b
    if op == "−":
        return a - b
    if op == "×":
        return a * b
    return a / b if b != 0 else None


def fnum(v):
    return str(v.numerator) if v.denominator == 1 else None


def chain(nums, ops):
    """BODMAS one step at a time. Returns (value, [token lists after each step]) or (None, why)."""
    nums = [F(n) for n in nums]
    ops = list(ops)
    states = []
    while ops:
        k = next((j for j, o in enumerate(ops) if o in "×÷"), None)
        if k is None:
            k = 0
        r = apply(nums[k], ops[k], nums[k + 1])
        if r is None or r.denominator != 1 or r < 0:
            return None, (nums[k], ops[k], nums[k + 1])
        nums[k:k + 2] = [r]
        del ops[k]
        states.append((list(nums), list(ops)))
    return nums[0], states


def left_to_right(nums, ops):
    v = F(nums[0])
    for o, n in zip(ops, nums[1:]):
        v = apply(v, o, F(n))
        if v is None:
            return None
    return v


def text_of(nums, ops):
    out = [str(nums[0])]
    for o, n in zip(ops, nums[1:]):
        out += [o, str(n)]
    return " ".join(out)


# ── P1: signs for the boxes ──────────────────────────────────────────────────

def p1(rng, level, i):
    nums = [rng.randint(2, 20), rng.randint(2, 12), rng.randint(2, 12), rng.randint(2, 20)]
    sets = list(itertools.permutations("+−×÷", 3))
    key = sets[rng.randrange(len(sets))]
    v, states = chain(nums, key)
    need(v is not None and 1 <= v <= 200)
    need(any(o in "×÷" for o in key) and any(o in "+−" for o in key))
    # Second way: the key is the only set of three different signs that lands on the total.
    hits = [s for s in sets if chain(nums, s)[0] == v]
    assert key in hits
    need(len(hits) == 1)
    target = int(v)
    template = "%d □ %d □ %d □ %d = %d" % (nums[0], nums[1], nums[2], nums[3], target)
    # Distractors: a set that lands on the total only if you work left to right (the classic slip),
    # then sets that share two signs with the key.
    l2r = [s for s in sets if s != key and left_to_right(nums, s) == target]
    near = sorted([s for s in sets if s != key and s not in l2r], key=lambda s: -sum(a == b for a, b in zip(s, key)))
    pool = (l2r[:1] + near)[:3]
    need(len(pool) == 3)
    if level == "Medium":
        need(True)
    else:
        need(bool(l2r) or level != "Hard")

    def note(s):
        val, why = chain(nums, s)
        if val is None:
            a, o, b = why
            return "With %s, we would need %s %s %s, which is not a whole number here." % (" ".join(s), fnum(a) or a, o, fnum(b) or b) if o == "÷" else \
                "With %s the line goes below zero on the way." % " ".join(s)
        if s in l2r:
            return "Working left to right gives %d, but times and divide must come first. Done properly, %s gives %s." % (target, text_of(nums, s), fnum(val))
        return "%s comes to %s, not %d." % (text_of(nums, s), fnum(val), target)

    wrong = [(" ".join(s), note(s)) for s in pool]
    q = "Which signs should go in the boxes, in order, so that this is true? %s" % template
    hints = [
        "Try each set of signs. Always do times and divide before plus and minus.",
        "Put the signs of one option in the boxes and work the line out properly.",
        "A similar one: 6 □ 2 □ 3 = 12 works with + and ×, because 6 + 2 × 3 = 12.",
    ]
    first_filled = text_of(nums, key)
    step_lines = []
    cur_n, cur_o = nums, key
    prev_text = first_filled
    for (sn, so) in states[:-1]:
        t = text_of([fnum(x) for x in sn], so)
        step_lines.append("%s = %s" % (prev_text, t))
        prev_text = t
    steps = [
        "Try %s: %s." % (" ".join(key), first_filled),
        "Times and divide first, then plus and minus from left to right: %s." % (" = ".join([first_filled] + [text_of([fnum(x) for x in sn], so) for sn, so in states[:-1]] + [str(target)])),
        "It comes to %d, so the signs are %s." % (target, " ".join(key)),
    ]
    if len(steps[1]) > 250:
        steps[1] = "Times and divide first, then plus and minus: %s = %d." % (first_filled, target)
    # The lesson: test the left-to-right trap (or a near set) first, then the key.
    trap = pool[0]
    tv, _ = chain(nums, trap)
    trap_text = text_of(nums, trap)
    md = next(j for j, o in enumerate(key) if o in "×÷")
    first_part = "%d %s %d" % (nums[md], key[md], nums[md + 1])
    parts = ["%d %s %d" % (nums[j], key[j], nums[j + 1]) for j in range(3)]
    beats = [
        beat("Three boxes to fill with signs, so that the line comes to %d." % target,
             W("g", template, tone="given", label=True)),
    ]
    if tv is not None:
        tv_s = fnum(tv)
        beats.append(beat("Try %s first. Done in the proper order, %s comes to %s. Not %d." % (
            " ".join(SIGN_WORD[o] for o in trap), trap_text.replace("×", "times").replace("÷", "divided by").replace("+", "plus").replace("−", "minus"), tv_s, target),
            W("t", trap_text), W("t1", "%s = %s" % (trap_text, tv_s)), STRIKE("t", trap_text)))
    else:
        beats.append(beat("Try %s first. That needs a division that is not a whole number here, so it cannot land on %d." % (
            " ".join(SIGN_WORD[o] for o in trap), target), W("t", trap_text), STRIKE("t", trap_text)))
    beats.append(beat("Now try %s. Which part do we work out first?" % " ".join(SIGN_WORD[o] for o in key),
                      W("k", first_filled),
                      ask=choose(first_part, [p for p in parts if p != first_part],
                                 "Times and divide come before plus and minus. So %s goes first." % first_part.replace("×", "times").replace("÷", "divided by"))))
    for j, ln in enumerate(step_lines):
        r = ln.split(" = ")[1]
        beats.append(beat("%s. So the line is now %s." % (
            "First, %s" % first_part.replace("×", "times").replace("÷", "divided by") if j == 0 else "Next, left to right",
            r.replace("×", "times").replace("÷", "divided by").replace("+", "plus").replace("−", "minus")),
            W("s%d" % j, ln)))
    beats += [
        beat("And that comes to %d. That is the one." % target,
             W("ans", "%s = %d" % (first_filled, target), tone="answer"), MARK("ans", str(target))),
        beat("So the signs are %s. For box puzzles, test each set and follow the proper order every time." % ", ".join(SAY_OP[o] for o in key)),
    ]
    return Q("signs-in-boxes", level, q, (" ".join(key), "Yes! %s = %d, done in the proper order." % (first_filled, target)),
             wrong, hints, steps, beats, board="expr")


# ── Magic squares ────────────────────────────────────────────────────────────

LO_SHU = [[2, 7, 6], [9, 5, 1], [4, 3, 8]]


def magic(rng):
    g = [row[:] for row in LO_SHU]
    for _ in range(rng.randint(0, 3)):
        g = [list(r) for r in zip(*g[::-1])]
    if rng.random() < 0.5:
        g = [r[::-1] for r in g]
    m = rng.randint(1, 4)
    c = rng.randint(0, 15)
    g = [[m * x + c for x in r] for r in g]
    return g, 3 * (5 * m + c)


def lines_of():
    out = []
    for r in range(3):
        out.append(("row", [(r, c) for c in range(3)]))
    for c in range(3):
        out.append(("column", [(r, c) for r in range(3)]))
    out.append(("diagonal", [(0, 0), (1, 1), (2, 2)]))
    out.append(("diagonal", [(0, 2), (1, 1), (2, 0)]))
    return out


def is_magic(g):
    sums = {sum(g[r][c] for r, c in cells) for _, cells in lines_of()}
    return len(sums) == 1


ROWN = ["Top row", "Middle row", "Bottom row"]


def grid_text(g, hide):
    parts = []
    for r in range(3):
        parts.append("%s: %s." % (ROWN[r], ", ".join(hide.get((r, c), str(g[r][c])) for c in range(3))))
    return " ".join(parts)


def line_name(kind, cells):
    if kind == "row":
        return ROWN[cells[0][0]].lower()
    if kind == "column":
        return ["first", "middle", "last"][cells[0][1]] + " column"
    return "diagonal"


def p2(rng, level, i):
    g, S = magic(rng)
    assert is_magic(g)
    L = lines_of()
    # one complete line shown, a target cell X whose line has its other two cells shown
    full = L[rng.randrange(len(L))]
    tline = L[rng.randrange(len(L))]
    need(tline != full)
    free = [cell for cell in tline[1] if cell not in full[1]]
    need(free)
    x = free[rng.randrange(len(free))]
    others = [cell for cell in tline[1] if cell != x]
    shown = set(full[1]) | set(others)
    need(x not in shown)
    hide = {}
    letters = iter(["A", "B", "C", "D", "E", "F"])
    for r in range(3):
        for c in range(3):
            if (r, c) == x:
                hide[(r, c)] = "X"
            elif (r, c) not in shown:
                hide[(r, c)] = next(letters) if level == "Hard" else "?"
    # how many cells are hidden: keep at least 3 hidden besides X for Medium/Hard
    need(len(hide) >= (4 if level != "Easy" else 3))
    ans = g[x[0]][x[1]]
    fv = [g[r][c] for r, c in full[1]]
    ov = [g[r][c] for r, c in others]
    assert sum(fv) == S and S - sum(ov) == ans
    # Second way: the centre is a third of the magic total, and the square is magic.
    assert g[1][1] * 3 == S
    wrong = [
        slip("%d − %d" % (S, ov[0]), "That takes away only one number: {sum}. Take away both %d and %d from %d." % (ov[0], ov[1], S)),
        slip("%d + %d" % (ov[0], ov[1]), "That adds the two numbers we know: {sum}. X is what they are short of the total %d." % S),
        slip("%d ÷ 3" % S, "That is the centre number, a third of the total: {sum}. X is the number that completes its own line."),
        ("%d" % (ans + 1), "Check it: %d + %d + %d = %d, not %d." % (ans + 1, ov[0], ov[1], S + 1, S)),
    ]
    need(ans != S // 3 or True)
    q = "In this magic square, every row, column and diagonal adds up to the same total. %s What is X?" % grid_text(g, hide)
    hints = [
        "Find a line where all three numbers are shown. Its total is the magic total.",
        "Then look at the line through X. X is the magic total take away the other two numbers.",
        "A similar one: if each line makes 15 and X sits with 8 and 1, then X = 15 − 8 − 1 = 6.",
    ]
    steps = [
        "The %s is complete: %d + %d + %d = %d, so every line adds up to %d." % (line_name(*full), fv[0], fv[1], fv[2], S, S),
        "X is in the %s with %d and %d." % (line_name(*tline), ov[0], ov[1]),
        "X = %d − %d − %d = %d." % (S, ov[0], ov[1], ans),
    ]
    beats = [
        beat("In a magic square, every row, every column and both diagonals add up to the same total. We must find X.",
             W("g", "Magic square.  X = ?", tone="given", label=True)),
        beat("We need the magic total first. Which line has all three numbers?",
             ask=choose("the %s" % line_name(*full), ["the %s" % line_name(*tline), "none of them"],
                        "The %s shows %d, %d and %d, with no letters. So it gives the total." % (line_name(*full), fv[0], fv[1], fv[2]))),
        beat("%d plus %d plus %d is %d. So every line adds up to %d." % (fv[0], fv[1], fv[2], S, S),
             W("t", "%d + %d + %d = %d" % (fv[0], fv[1], fv[2], S)), W("tl", "every line = %d" % S, label=True)),
        beat("X sits in the %s, with %d and %d. Those three must make %d too." % (line_name(*tline), ov[0], ov[1], S),
             W("xl", "X + %d + %d = %d" % (ov[0], ov[1], S), label=True)),
        beat("So X is %d take away %d, take away %d. What is X?" % (S, ov[0], ov[1]),
             ask=choose(str(ans), [str(S - ov[0]), str(sum(ov))],
                        "%d take away %d is %d, and take away %d more leaves %d." % (S, ov[0], S - ov[0], ov[1], ans))),
        beat("%d take away %d is %d. Take away %d more and we reach %d. So X is %d." % (S, ov[0], S - ov[0], ov[1], ans, ans),
             W("ans", "%d − %d − %d = %d" % (S, ov[0], ov[1], ans), tone="answer"), MARK("ans", str(ans))),
        beat("Check: %d plus %d plus %d is %d. It makes the magic total." % (ans, ov[0], ov[1], S),
             W("c", "%d + %d + %d = %d" % (ans, ov[0], ov[1], S))),
        beat("In a magic square, find the total from a full line first. Then each missing number is the total take away the other two."),
    ]
    return Q("magic-square-missing", level, q, (str(ans), "Yes! Every line makes %d, and %d − %d − %d = %d." % (S, S, ov[0], ov[1], ans)),
             wrong, hints, steps, beats, board="expr")


def p2b(rng, level, i):
    """Centre from the magic total, then a corner through the centre (two steps)."""
    g, S = magic(rng)
    c = g[1][1]
    corners = [(0, 0), (0, 2), (2, 0), (2, 2)]
    x = corners[rng.randrange(4)]
    opp = (2 - x[0], 2 - x[1])
    ans = g[x[0]][x[1]]
    ov = g[opp[0]][opp[1]]
    # the other cells shown except centre and X; give the magic total in words
    hide = {(1, 1): "Y", x: "X"}
    for cell in [(0, 1), (1, 0), (1, 2), (2, 1)]:
        if rng.random() < 0.5:
            hide[cell] = "?"
    assert S - c - ov == ans and 3 * c == S
    wrong = [
        slip("%d − %d" % (S, ov), "That forgets the centre number: {sum}. The diagonal has three numbers: X, the centre and %d." % ov),
        slip("%d ÷ 3" % S, "That is the centre number: {sum}. X is in the corner."),
        slip("%d − %d" % (S, c), "That takes away only the centre: {sum}. Take away %d as well." % ov),
        ("%d" % (ans + 3), "Check it: %d + %d + %d = %d, not %d." % (ans + 3, c, ov, S + 3, S)),
    ]
    q = "In a magic square every row, column and diagonal adds up to %d. %s What is X?" % (S, grid_text(g, hide))
    hints = [
        "The centre of a 3 by 3 magic square is always the total divided by 3.",
        "X is on a diagonal with the centre and %d." % ov,
        "A similar one: total 15, so the centre is 5; a corner opposite 8 is 15 − 5 − 8 = 2.",
    ]
    steps = [
        "The centre Y = %d ÷ 3 = %d." % (S, c),
        "X is on a diagonal with Y and %d." % ov,
        "X = %d − %d − %d = %d." % (S, c, ov, ans),
    ]
    beats = [
        beat("Every line of this magic square adds up to %d. We must find X, in a corner." % S,
             W("g", "Every line = %d.  X = ?" % S, tone="given", label=True)),
        beat("Here is a fact about every 3 by 3 magic square: the centre number is the total divided by 3.",
             W("f", "centre = total ÷ 3", label=True)),
        beat("So what is the centre, Y?",
             ask=choose(str(c), [str(S - c), str(S // 2) if S % 2 == 0 else str(c + 3)],
                        "%d divided by 3 is %d." % (S, c))),
        beat("%d divided by 3 is %d. So Y is %d." % (S, c, c), W("y", "%d ÷ 3 = %d" % (S, c))),
        beat("X is on a diagonal with Y and %d. The diagonal must make %d." % (ov, S),
             W("d", "X + %d + %d = %d" % (c, ov, S), label=True)),
        beat("%d take away %d is %d. Take away %d more and we reach %d. So X is %d." % (S, c, S - c, ov, ans, ans),
             W("ans", "%d − %d − %d = %d" % (S, c, ov, ans), tone="answer"), MARK("ans", str(ans))),
        beat("Check: %d plus %d plus %d is %d." % (ans, c, ov, S), W("c", "%d + %d + %d = %d" % (ans, c, ov, S))),
        beat("Remember the centre fact: total divided by 3. Then any line through the centre gives the missing number."),
    ]
    return Q("magic-square-centre", level, q, (str(ans), "Yes! The centre is %d ÷ 3 = %d, and %d − %d − %d = %d." % (S, c, S, c, ov, ans)),
             wrong, hints, steps, beats, board="expr")


# ── P3: a grid whose columns follow one rule ─────────────────────────────────

SHORT = {"sum-square": "add, then times itself", "diff-square": "take away, then times itself",
         "squares-sum": "times each by itself, then add", "times-plus": "multiply, then add both"}

RULES = {
    "sum-square": (lambda t, m: (t + m) * (t + m), "add them, then multiply the answer by itself",
                   lambda t, m: "(%d + %d) × (%d + %d)" % (t, m, t, m)),
    "diff-square": (lambda t, m: (t - m) * (t - m), "take the middle from the top, then multiply the answer by itself",
                    lambda t, m: "(%d − %d) × (%d − %d)" % (t, m, t, m)),
    "squares-sum": (lambda t, m: t * t + m * m, "multiply each by itself, then add",
                    lambda t, m: "%d × %d + %d × %d" % (t, t, m, m)),
    "times-plus": (lambda t, m: t * m + t + m, "multiply them, then add both numbers",
                   lambda t, m: "%d × %d + %d + %d" % (t, m, t, m)),
}


def p3(rng, level, i):
    names = list(RULES)
    rule = names[i % len(names)]
    fn, words, expr = RULES[rule]
    cols = []
    for _ in range(3):
        t = rng.randint(3, 15)
        m = rng.randint(1, t - 1) if rule == "diff-square" else rng.randint(2, 9)
        cols.append((t, m, fn(t, m)))
    need(len({c[0] for c in cols}) == 3 and all(c[2] <= 400 for c in cols))
    need(all(c[0] - c[1] >= 2 for c in cols) or rule != "diff-square")
    # No other rule may fit the first two columns.
    for other in names:
        if other != rule:
            need(not all(RULES[other][0](t, m) == b for t, m, b in cols[:2]))
    t, m, ans = cols[2]
    # Second way: compute the expression text with the lesson checker's parser.
    from lib import value_of
    assert value_of(expr(t, m)) == ans
    others = [RULES[o][0](t, m) for o in names if o != rule]
    wrong = []
    for o in names:
        if o != rule:
            # the first column where that rule does not give the bottom number
            ci = next(j for j in range(2) if RULES[o][0](cols[j][0], cols[j][1]) != cols[j][2])
            test = "Test it on the %s column: it does not give %d." % (["first", "second"][ci], cols[ci][2])
            if o == "diff-square" and t < m:
                wrong.append(wslip("(%d − %d) × (%d − %d)" % (m, t, m, t), "That uses a different rule: take one number from the other, "
                                   "then multiply the answer by itself: {sum}. %s" % test))
            else:
                wrong.append(wslip(RULES[o][2](t, m), "That uses a different rule: %s: {sum}. %s" % (RULES[o][1], test)))
    wrong.append(slip("%d × %d" % (t, m), "That only multiplies the two numbers: {sum}. Check the rule on the first column."))
    wrong.append(("%d" % (ans + 1), "Check it: %d − 1 = %d, and Z = %s = %d." % (ans + 1, ans, expr(t, m), ans)))
    q = ("Look at this square of numbers. Top row: %d, %d, %d. Middle row: %d, %d, %d. Bottom row: %d, %d, Z. "
         "The numbers going down each column follow the same rule. Which number is in place of Z?") % (
        cols[0][0], cols[1][0], cols[2][0], cols[0][1], cols[1][1], cols[2][1], cols[0][2], cols[1][2])
    hints = [
        "Use the top two numbers of a column to make the bottom one. Find a rule that works for the first column.",
        "Test your rule on the second column before you use it on the third.",
        "A similar one: 2, 3 gives 25 and 4, 1 gives 25 with the rule (top + middle) × (top + middle).",
    ]
    steps = [
        "First column: %s = %d." % (expr(cols[0][0], cols[0][1]), cols[0][2]),
        "Second column: %s = %d. The rule fits both." % (expr(cols[1][0], cols[1][1]), cols[1][2]),
        "Third column: Z = %s = %d." % (expr(t, m), ans),
    ]
    c1, c2 = cols[0], cols[1]
    beats = [
        beat("A square of numbers. Each column follows the same rule, going down. We must find Z, at the bottom of the third column.",
             W("g", "Each column follows the same rule.  Z = ?", tone="given", label=True)),
        beat("The first column is %d, %d and %d. The second is %d, %d and %d. Which rule works for both columns?" % (
            c1[0], c1[1], c1[2], c2[0], c2[1], c2[2]),
             ask=choose(SHORT[rule], [SHORT[o] for o in names if o != rule][:2],
                        speak("Test it: %s = %d, and %s = %d. Only this rule fits both." % (expr(c1[0], c1[1]), c1[2], expr(c2[0], c2[1]), c2[2])))),
        beat("Let's test it. The first column works, and so does the second.",
             W("r1", "%s = %d" % (expr(c1[0], c1[1]), c1[2])), W("r2", "%s = %d" % (expr(c2[0], c2[1]), c2[2]))),
        beat("A rule must work every time, and it does. Now the third column: %d and %d." % (t, m),
             W("r3", "rule: %s" % SHORT[rule], label=True)),
        beat("So Z is %s. Work it out, one step at a time." % expr(t, m).replace("×", "times").replace("+", "plus").replace("−", "minus"),
             W("ans", "%s = %d" % (expr(t, m), ans), tone="answer"), MARK("ans", str(ans))),
        beat("So Z is %d. Find a rule in one complete column, test it on another, and only then use it on the column with the gap." % ans),
    ]
    return Q("column-rule", level, q, (str(ans), "Yes! The rule is: %s. So Z = %s = %d." % (words, expr(t, m), ans)),
             wrong, hints, steps, beats, board="expr")


# ── P4: queues and ranks ─────────────────────────────────────────────────────

def p4(rng, level, i):
    name = NAMES[i % len(NAMES)]
    other = NAMES[(i + 5) % len(NAMES)]
    kind = ["total", "between", "total-gap", "total", "between", "total-gap", "total", "between"][i % 8]
    place = pick(("p4p", i), [("queue", "front", "back", "children"), ("row", "left", "right", "children"),
                              ("class", "top", "bottom", "students")])
    what, end1, end2, who = place
    if kind == "total":
        f = rng.randint(8, 30)
        b = rng.randint(8, 30)
        ans = f + b - 1
        line = list(range(1, ans + 1))
        assert line.index(f) == ans - b   # second way: count from the other end
        q = "In a %s, %s is %s from the %s and %s from the %s. How many %s are there in the %s?" % (
            what, name, ordinal(f), end1, ordinal(b), end2, who, what)
        wrong = [
            slip("%d + %d" % (f, b), "That counts %s twice, once from the %s and once from the %s: {sum}. Take 1 away." % (name, end1, end2)),
            slip("%d + %d − 2" % (f, b), "That leaves %s out: {sum}. %s is in the %s too, so take away only 1." % (name, name, what)),
            slip("%d + %d + 1" % (f, b), "That adds 1: {sum}. %s was counted twice, so we take 1 away instead." % name),
        ]
        expr_t = "%d + %d − 1" % (f, b)
        steps = [
            "%s has %d %s up to and including %s from the %s, and %d from the %s." % (name, f, who, "herself" if i % 2 == 0 else "themselves", end1, b, end2),
            "Adding them counts %s twice: %d + %d = %d." % (name, f, b, f + b),
            "So the %s has %d + %d − 1 = %d %s." % (what, f, b, ans, who),
        ]
        steps[0] = "Counting from the %s, %s is number %d; from the %s, number %d." % (end1, name, f, end2, b)
        hints = [
            "Count the %s from the %s up to %s, and from the %s up to %s." % (who, end1, name, end2, name),
            "Adding the two counts counts %s twice." % name,
            "A similar one: 5th from the front and 3rd from the back makes 5 + 3 − 1 = 7 in the line.",
        ]
        beats = [
            beat("%s is %s from the %s and %s from the %s. How many are in the %s altogether?" % (name, ordinal(f), end1, ordinal(b), end2, what),
                 W("g", "%s: %s from the %s, %s from the %s" % (name, ordinal(f), end1, ordinal(b), end2), tone="given", label=True)),
            beat("From the %s, there are %d up to and including %s. From the %s, there are %d, again including %s." % (end1, f, name, end2, b, name),
                 W("a", "%d + %d = %d" % (f, b, f + b))),
            beat("Adding gives %d. But is that the number in the %s?" % (f + b, what),
                 ask=choose("no, %s is counted twice" % name, ["yes, it is %d" % (f + b), "no, add 1 more"],
                            "%s is in both counts, once from each end. So %d counts %s twice." % (name, f + b, name))),
            beat("%s was counted twice, so we take 1 away." % name,
                 W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
            beat("Check with a small line: 3rd from the front and 2nd from the back. That is 3 plus 2 minus 1, which is 4. Draw it: it works.",
                 W("c", "3 + 2 − 1 = 4")),
            beat("So there are %d in the %s. When a place is counted from both ends, add the two places and take away 1." % (ans, what)),
        ]
    elif kind == "between":
        n = rng.randint(30, 70)
        f = rng.randint(5, 25)
        b = rng.randint(5, 25)
        need(f + b < n - 2)
        ans = n - f - b
        posB = n - b + 1
        assert posB - f - 1 == ans   # second way: positions
        q = "There are %d %s in a %s. %s is %s from the %s and %s is %s from the %s. How many %s are between %s and %s?" % (
            n, who, what, name, ordinal(f), end1, other, ordinal(b), end2, who, name, other)
        wrong = [
            slip("%d − %d − %d + 2" % (n, f, b), "That counts %s and %s too: {sum}. We want only those between them." % (name, other)),
            slip("%d − %d − %d + 1" % (n, f, b), "That counts one of the two: {sum}. %s and %s are not between themselves." % (name, other)),
            slip("%d − %d − %d − 1" % (n, f, b), "That takes away 1 too many: {sum}. %s uses up %d places and %s uses up %d." % (name, f, other, b)),
        ]
        expr_t = "%d − %d − %d" % (n, f, b)
        hints = [
            "%s and the %s ahead of %s use up %d places. %s and those behind use up %d places." % (name, who, name, f, other, b),
            "Take both groups away from %d." % n,
            "A similar one: 20 in a line, 4th from the front and 6th from the back: 20 − 4 − 6 = 10 between them.",
        ]
        steps = [
            "%s and everyone in front of %s: %d places." % (name, "her" if i % 2 == 0 else "him", f),
            "%s and everyone behind: %d places." % (other, b),
            "Between them: %d − %d − %d = %d." % (n, f, b, ans),
        ]
        beats = [
            beat("There are %d in the %s. %s is %s from the %s and %s is %s from the %s. How many are between them?" % (
                n, what, name, ordinal(f), end1, other, ordinal(b), end2),
                 W("g", "%d in all.  %s: %s from %s.  %s: %s from %s." % (n, name, ordinal(f), end1, other, ordinal(b), end2), tone="given", label=True)),
            beat("From the %s, %s and those before make %d places. From the %s, %s and those after make %d places." % (end1, name, f, end2, other, b),
                 W("a", "%s end: %d places" % (end1, f), label=True), W("b", "%s end: %d places" % (end2, b), label=True)),
            beat("Who is left once we take both groups away?",
                 ask=choose("only those between them", ["everyone", "%s and %s" % (name, other)],
                            "The two groups include %s and %s themselves. What is left is only those between them." % (name, other))),
            beat("So we take both groups away from %d." % n,
                 W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
            beat("Check: %d plus %d plus %d is %d. Every place is counted once." % (f, ans, b, n),
                 W("c", "%d + %d + %d = %d" % (f, ans, b, n))),
            beat("So %d are between them. Count each end group including the person named, and take both from the total." % ans),
        ]
    else:
        f = rng.randint(5, 25)
        k = rng.randint(3, 20)
        b = rng.randint(5, 25)
        ans = f + k + b
        assert (ans - b + 1) - f - 1 == k
        order = {"queue": "ahead of", "row": "to the left of", "class": "above"}[what]
        q = "In a %s, %s is %s from the %s. %s is %s from the %s. %s is %s %s, and there are %d %s between them. How many %s are in the %s?" % (
            what, name, ordinal(f), end1, other, ordinal(b), end2, name, order, other, k, who, who, what)
        wrong = [
            slip("%d + %d + %d − 1" % (f, k, b), "That takes 1 away: {sum}. Nobody is counted twice here: %s and %s are different people." % (name, other)),
            slip("%d + %d + %d + 2" % (f, k, b), "That adds %s and %s again: {sum}. Each is already inside their own count." % (name, other)),
            slip("%d + %d" % (f, b), "That leaves out the %d between them: {sum}." % k),
        ]
        expr_t = "%d + %d + %d" % (f, k, b)
        hints = [
            "Split the %s into three parts: up to %s, between them, and from %s to the %s." % (what, name, other, end2),
            "Each part is already counted once. Add them.",
            "A similar one: 4th from the front, 3 between, 5th from the back makes 4 + 3 + 5 = 12.",
        ]
        steps = [
            "Up to and including %s: %d. Between them: %d." % (name, f, k),
            "From %s to the %s: %d." % (other, end2, b),
            "Total: %d + %d + %d = %d." % (f, k, b, ans),
        ]
        beats = [
            beat("%s is %s from the %s, %s is %s from the %s, and %d are between them. How many are in the %s?" % (
                name, ordinal(f), end1, other, ordinal(b), end2, k, what),
                 W("g", "%s: %s from %s.  %d between.  %s: %s from %s." % (name, ordinal(f), end1, k, other, ordinal(b), end2), tone="given", label=True)),
            beat("Split the %s into three parts: %d up to %s, %d between, and %d from %s to the %s." % (what, f, name, k, b, other, end2),
                 W("p", "parts: %d, %d, %d" % (f, k, b), label=True)),
            beat("Is anyone counted twice here?",
                 ask=choose("no, each part is separate", ["yes, take 1 away", "yes, take 2 away"],
                            "%s is only in the first part and %s only in the last. Nobody is in two parts." % (name, other))),
            beat("So we just add the three parts.", W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
            beat("Check from the %s: %s is number %d, so %s is number %d plus %d plus 1, which is %d. From the %s that makes %s %s. It fits." % (
                end1, name, f, other, f, k, f + k + 1, end2, other, ordinal(b)),
                 W("c", "%d + %d + 1 = %d" % (f, k, f + k + 1))),
            beat("So there are %d in the %s. Draw the line in parts and make sure nobody is counted twice." % (ans, what)),
        ]
    return Q("queue-" + kind, level, q, (str(ans), "Yes! %s = %d." % (expr_t, ans)), wrong, hints, steps, beats, board="expr")


# ── P5: two groups that overlap ──────────────────────────────────────────────

GROUPS = [("children", "like cricket", "like football", "cricket", "football", "like"),
          ("students", "are in the Maths club", "are in the Art club", "Maths", "Art", "are in"),
          ("families", "have a cat", "have a dog", "cat", "dog", "have"),
          ("people", "read Hindi", "read English", "Hindi", "English", "read"),
          ("children", "play the flute", "play the tabla", "flute", "tabla", "play")]


def p5(rng, level, i):
    who, la, lb, sa, sb, vb = GROUPS[i % len(GROUPS)]
    kind = ["both", "total", "neither", "both", "total", "neither", "both"][i % 7]
    both = rng.randint(4, 20)
    oa = rng.randint(3, 25)
    ob = rng.randint(3, 25)
    nei = rng.randint(2, 12) if kind == "neither" else 0
    a, b = oa + both, ob + both
    total = oa + ob + both + nei
    # Second way: build the two groups as sets and count.
    A = set(range(0, a))
    B = set(range(oa, oa + b))
    assert len(A & B) == both and len(A | B) + nei == total
    if kind == "both":
        ans = both
        q = "There are %d %s. Each of them likes at least one of the two: %d %s and %d %s. How many like both?" % (total, who, a, la, b, lb)
        q = "There are %d %s. Each of them %s at least one of the two: %d %s and %d %s. How many %s both?" % (
            total, who, {"like": "likes", "are in": "is in", "have": "has", "read": "reads", "play": "plays"}[vb], a, la, b, lb, vb)
        expr_t = "%d + %d − %d" % (a, b, total)
        wrong = [
            slip("%d + %d" % (a, b), "That adds the two groups: {sum}. Those who do both were counted twice, so compare with the total %d." % total),
            slip("%d − %d" % (total, a), "That is the number who do only %s: {sum}." % sb),
            slip("%d − %d" % (total, b), "That is the number who do only %s: {sum}." % sa),
        ]
        hints = ["Add the two groups. Why is it more than the total?", "The extra is those counted twice.",
                 "A similar one: 10 children, 7 and 6 in two groups: 7 + 6 − 10 = 3 in both."]
        steps = ["%d + %d = %d, which is more than %d." % (a, b, a + b, total),
                 "Those in both were counted twice: %d − %d = %d." % (a + b, total, both),
                 "So %d do both." % both]
        steps[2] = "So %d + %d − %d = %d do both." % (a, b, total, both)
        mid = [
            beat("Let's add the two groups. %d plus %d is %d." % (a, b, a + b), W("a", "%d + %d = %d" % (a, b, a + b))),
            beat("But there are only %d %s! Why did we get %d?" % (total, who, a + b),
                 ask=choose("some were counted twice", ["we added wrongly" if False else "someone was left out", "the groups are equal"],
                            "Everyone who does both was counted once in each group. That makes the count too big.")),
            beat("Everyone who does both was counted once with %s and once again with %s. So the extra is exactly those who do both." % (sa, sb)),
            beat("%d plus %d, take away %d, is %d. So %d do both." % (a, b, total, both, both),
                 W("ans", "%s = %d" % (expr_t, both), tone="answer"), MARK("ans", str(both))),
        ]
    elif kind == "total":
        ans = oa + ob + both
        q = "In a group of %s, %d %s, %d %s, and %d %s both. Everyone %s at least one. How many %s are in the group?" % (
            who, a, la, b, lb, both, vb, {"like": "likes", "are in": "is in", "have": "has", "read": "reads", "play": "plays"}[vb], who)
        expr_t = "%d + %d − %d" % (a, b, both)
        wrong = [
            slip("%d + %d" % (a, b), "That counts the %d who do both twice: {sum}. Take them away once." % both),
            slip("%d + %d + %d" % (a, b, both), "That adds the %d again: {sum}. They are already counted twice." % both),
            slip("%d + %d − 2 × %d" % (a, b, both), "That takes the %d away twice: {sum}. They should stay in the count once." % both),
        ]
        hints = ["Adding the two groups counts some people twice. Who?", "Take away those who do both, once.",
                 "A similar one: 8 and 5 in two groups, 2 in both: 8 + 5 − 2 = 11 people."]
        steps = ["%d + %d = %d counts the %d who do both twice." % (a, b, a + b, both),
                 "Total: %d + %d − %d = %d." % (a, b, both, ans)]
        mid = [
            beat("Adding the two groups gives %d plus %d, which is %d." % (a, b, a + b), W("a", "%d + %d = %d" % (a, b, a + b))),
            beat("But is %d the number of %s?" % (a + b, who),
                 ask=choose("no, %d were counted twice" % both, ["yes", "no, add %d more" % both],
                            "The %d who do both are in the %s group and in the %s group. They were counted twice." % (both, sa, sb))),
            beat("So we take the %d away once." % both,
                 W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
        ]
    else:
        ans = both
        q = "There are %d %s. %d %s, %d %s, and %d %s neither. How many %s both?" % (total, who, a, la, b, lb, nei, vb if vb != "are in" else "are in", vb)
        expr_t = "%d + %d + %d − %d" % (a, b, nei, total)
        wrong = [
            slip("%d + %d − %d" % (a, b, total), "That forgets the %d who do neither: {sum}. They are in the total but in neither group." % nei),
            slip("%d + %d" % (both, nei), "That adds the %d who do neither to those who do both: {sum}. They do not belong to both groups." % nei),
            slip("%d − %d" % (total, nei), "That is how many do at least one: {sum}. We want how many do both."),
        ]
        hints = ["First find how many do at least one.", "Then add the two groups and compare.",
                 "A similar one: 20 children, 3 do neither, groups of 10 and 12: 10 + 12 + 3 − 20 = 5 do both."]
        steps = ["At least one: %d − %d = %d." % (total, nei, total - nei),
                 "Both: %d + %d − %d = %d." % (a, b, total - nei, both),
                 "In one line: %d + %d + %d − %d = %d." % (a, b, nei, total, both)]
        mid = [
            beat("%d do neither, so they are in no group. The rest do at least one: %d take away %d is %d." % (nei, total, nei, total - nei),
                 W("a", "%d − %d = %d" % (total, nei, total - nei))),
            beat("The two groups add up to %d plus %d, which is %d. That is more than %d. Why?" % (a, b, a + b, total - nei),
                 W("b", "%d + %d = %d" % (a, b, a + b)),
                 ask=choose("those who do both are counted twice", ["someone was left out", "the %d were added" % nei],
                            "Those who do both sit in both groups, so they were counted twice.")),
            beat("So the extra is those who do both. In one line: the two groups, plus those doing neither, take away everyone.",
                 W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
        ]
    beats = [beat("Here are the facts. %s" % q.split("?")[0].split(". ", 1)[-1] + "?",
                  W("g", "%s: %d. %s: %d. %s" % (sa.capitalize() if sa.islower() else sa, a, sb.capitalize() if sb.islower() else sb, b,
                                                   "Both: %d. Total = ?" % both if kind == "total" else ("Total: %d. Neither: %d. Both = ?" % (total, nei) if kind == "neither" else "Total: %d. Both = ?" % total)),
                    tone="given", label=True))]
    beats += mid
    onlya, onlyb = a - both, b - both
    beats.append(beat("Check. Only %s: %d take away %d is %d. Only %s: %d take away %d is %d. Together with the %d who do both%s, that makes %d." % (
        sa, a, both, onlya, sb, b, both, onlyb, both, " and the %d who do neither" % nei if nei else "", total),
        W("c1", "%d − %d = %d" % (a, both, onlya)), W("c2", "%d − %d = %d" % (b, both, onlyb)),
        W("c3", ("%d + %d + %d + %d = %d" % (onlya, both, onlyb, nei, total)) if nei else ("%d + %d + %d = %d" % (onlya, both, onlyb, total)))))
    beats.append(beat("When two groups overlap, adding them counts the overlap twice. Compare with the real total to find it."))
    return Q("overlap-" + kind, level, q, (str(ans), "Yes! %s = %d." % (expr_t, ans)), wrong, hints, steps, beats, board="expr")


# ── P6: working backwards ────────────────────────────────────────────────────

def p6(rng, level, i):
    name = NAMES[(i + 2) % len(NAMES)]
    thing = pick(("p6t", i), [("sweets", "ate"), ("marbles", "lost"), ("stickers", "used"), ("rupees", "spent")])
    item, verb = thing
    left = rng.randint(5, 30)
    k = rng.randint(2, 15)
    j = rng.randint(2, 12) if level == "Hard" else 0
    half = rng.choice([2, 3]) if level == "Hard" else 2
    # forward: start s; (Hard) verb j first; then gave away (1 - 1/half) of the rest... keep it "gave half to sister"
    # s → s − j → (s − j) ÷ half kept ... simpler: gives away half, keeps half.
    start = (left + k) * half + j
    frac_word = {2: "half", 3: "two-thirds"}[half]
    keep_word = {2: "half", 3: "one-third"}[half]
    # Second way: run the story forwards.
    s = start - j
    assert s % half == 0
    s = s // half
    s -= k
    assert s == left
    if level == "Hard":
        story = "%s had some %s. %s %s %d of them. Then %s gave %s of the rest to a friend, and after that gave %d to a brother. Now %d are left. How many %s did %s have at first?" % (
            name, item, "She" if i % 2 == 0 else "He", verb, j, "she" if i % 2 == 0 else "he", frac_word, k, left, item, name)
        expr_t = "(%d + %d) × %d + %d" % (left, k, half, j)
    else:
        story = "%s had some %s. %s gave half of them to a friend, and then gave %d to a sister. Now %d are left. How many %s did %s have at first?" % (
            name, item, "She" if i % 2 == 0 else "He", k, left, item, name)
        expr_t = "(%d + %d) × %d" % (left, k, half)
    if item == "rupees":
        story = story.replace("some rupees", "some money, in rupees").replace("Now %d are left" % left, "Now ₹%d is left" % left).replace("gave %d to" % k, "gave ₹%d to" % k).replace("%s %d of them" % (verb, j), "%s ₹%d" % (verb, j))
        story = story.replace("How many rupees did %s have at first?" % name, "How much money did %s have at first, in rupees?" % name)
    wrong = [
        slip(("%d × %d + %d + %d" % (left, half, k, j)) if j else ("%d × %d + %d" % (left, half, k)),
             "That undoes the steps in the other order: {sum}. Start from the end: first add back the %d, then undo the %s." % (k, frac_word)),
        slip("(%d + %d) × %d" % (left, k, half), "That forgets the %d %s at the very start: {sum}." % (j, {"ate": "eaten"}.get(verb, verb))) if j else
        slip("%d × %d" % (left, half), "That forgets the %d given at the end: {sum}. Add it back first." % k),
        slip(("%d + %d + %d" % (left, k, j)) if j else ("%d + %d" % (left, k)),
             "That forgets to undo the %s: {sum}. Only %s was kept, so multiply by %d." % (frac_word, keep_word, half)),
        ("%d" % (start + half), ("Check it: (%d − %d) ÷ %d − %d = %d, not %d." % (start + half, j, half, k, left + 1, left)) if j else
         ("Check it: %d ÷ %d − %d = %d, not %d." % (start + half, half, k, left + 1, left))),
    ]
    q = story
    hints = [
        "Work backwards from the end. Undo the last thing first.",
        "Adding back the %d comes first. Then %s was kept, so multiply by %d." % (k, keep_word, half),
        "A similar one: gave half away, then 3 more, 5 left: (5 + 3) × 2 = 16 at first.",
    ]
    steps = [
        "Undo the last step: %d + %d = %d (before the %d were given)." % (left, k, left + k, k),
        "Undo the %s: %d was %s of the pile, so %d × %d = %d." % (frac_word, left + k, keep_word, left + k, half, (left + k) * half),
    ]
    if j:
        steps.append("Undo the first step: %d + %d = %d. At first: %d." % ((left + k) * half, j, start, start))
    else:
        steps.append("So %s had %d at first." % (name, start))
    beats = [
        beat("We know how the story ends: %d left. We must find how it started. So we work backwards." % left,
             W("g", "%s → ... → %d left" % ("start", left), tone="given", label=True)),
        beat("What was the very last thing that happened?",
             ask=choose("gave away %d" % k, ["gave away %s" % frac_word, "%s %d" % (verb, j) if j else "kept %s" % keep_word],
                        "The last step of the story was giving %d away. We undo that first." % k)),
        beat("To undo giving away %d, we add %d back. Before that, there were %d plus %d, which is %d." % (k, k, left, k, left + k),
             W("s1", "%d + %d = %d" % (left, k, left + k))),
        beat("Before that, %s gave %s away and kept %s. So %d was %s of the pile. To undo it, we multiply by %d." % (
            name, frac_word, keep_word, left + k, keep_word, half),
             W("s2", "%d × %d = %d" % (left + k, half, (left + k) * half))),
    ]
    if j:
        beats.append(beat("And first of all, %d were %s. Add them back: %d plus %d is %d." % (j, verb, (left + k) * half, j, start),
                          W("s3", "%d + %d = %d" % ((left + k) * half, j, start))))
    beats += [
        beat("All in one line, working backwards:", W("ans", "%s = %d" % (expr_t, start), tone="answer"), MARK("ans", str(start))),
        beat("Check forwards. Start with %d%s. %s %d is %d, take away %d is %d. It ends on %d, just right." % (
            start, (", take away %d to get %d" % (j, start - j)) if j else "", keep_word.capitalize() + " of", start - j, (start - j) // half, k, left, left),
            W("c1", "%d ÷ %d = %d" % (start - j, half, (start - j) // half)), W("c2", "%d − %d = %d" % ((start - j) // half, k, left))),
        beat("So %s had %d at first. To work backwards, undo the last step first: add back what was taken, and multiply back what was divided." % (name, start)),
    ]
    return Q("working-backwards", level, q, (str(start), "Yes! Working backwards: %s = %d." % (expr_t, start)),
             wrong, hints, steps, beats, board="expr")


# ── P7: handshakes and matches ───────────────────────────────────────────────

def p7(rng, level, i):
    kind = ["hands", "matches", "hands", "twice", "matches", "hands"][i % 6]
    n = rng.randint(6, 15) if level != "Hard" else rng.randint(12, 24)
    once = n * (n - 1) // 2
    assert once == sum(range(n))   # second way: 1 + 2 + ... + (n − 1)
    if kind == "twice":
        ans = n * (n - 1)
        expr_t = "%d × %d" % (n, n - 1)
        q = "In a league, %d teams each play every other team twice, once at home and once away. How many matches are played?" % n
        wrong = [
            slip("%d × %d ÷ 2" % (n, n - 1), "That counts each pair once: {sum}. Here every pair plays twice."),
            slip("%d × %d" % (n, n), "That lets each team play itself: {sum}. A team does not play itself. Each team plays %d others." % (n - 1)),
            slip("%d × %d × 2" % (n, n - 1), "That doubles again: {sum}. Already %d × %d counts each pair twice, once for each home ground." % (n, n - 1)),
        ]
        hints = ["Each team plays every other team at home once. How many home games does one team have?",
                 "Every match is somebody's home game.", "A similar one: 4 teams, each plays 3 home games: 4 × 3 = 12 matches."]
        steps = ["Each team has %d home matches, one against each other team." % (n - 1),
                 "Every match is exactly one team's home match: %d × %d = %d." % (n, n - 1, ans)]
        beats = [
            beat("%d teams. Each pair plays twice, once on each ground. How many matches?" % n,
                 W("g", "%d teams, each pair plays twice" % n, tone="given", label=True)),
            beat("Think of home matches. Each team plays every other team once at home. How many home matches does one team have?",
                 ask=choose(str(n - 1), [str(n), str(2 * n)], "A team cannot play itself, so it plays the other %d teams at home." % (n - 1))),
            beat("Each of the %d teams has %d home matches, and every match is exactly one team's home match." % (n, n - 1),
                 W("a", "%d teams × %d home matches" % (n, n - 1), label=True)),
            beat("So we multiply.", W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
            beat("Check with 3 teams: each has 2 home matches, so 3 times 2 is 6. List them: each pair twice, 3 pairs, 6 matches. It works.",
                 W("c", "3 × 2 = 6")),
            beat("So %d matches are played. Count from one team's point of view, then make sure no match is counted twice." % ans),
        ]
        return Q("matches-twice", level, q, (str(ans), "Yes! %d teams × %d home matches = %d." % (n, n - 1, ans)),
                 wrong, hints, steps, beats, board="expr")
    if kind == "hands":
        q = "At a party, %d friends meet. Each friend shakes hands with every other friend exactly once. How many handshakes are there?" % n
        who = "friend"
    else:
        q = "In a chess club, %d players each play one game against every other player. How many games are played?" % n
        who = "player"
    # An even number of people, so that n × n ÷ 2 (everyone meeting themselves too) is a whole number.
    need(n % 2 == 0)
    expr_t = "%d × %d ÷ 2" % (n, n - 1)
    ans = once
    thing_w = "handshake" if kind == "hands" else "game"
    wrong = [
        slip("%d × %d" % (n, n - 1), "That counts every %s twice, once for each of the two people: {sum}. Halve it." % thing_w),
        slip("%d × %d ÷ 2" % (n, n + 1), "That adds the numbers from 1 up to %d: {sum}. The first %s meets only %d others, so add from 1 up to %d." % (
            n, who, n - 1, n - 1)),
        slip("%d × %d ÷ 2" % (n, n), "That lets each %s meet themselves too: {sum}. Nobody meets themselves. Each %s meets %d others." % (who, who, n - 1)),
    ]
    hints = ["How many others does one %s meet?" % who,
             "Multiply by the number of %ss, then think: is each %s counted twice?" % (who, "handshake" if kind == "hands" else "game"),
             "A similar one: 5 friends, each meets 4: 5 × 4 ÷ 2 = 10 handshakes."]
    steps = ["Each %s meets the other %d." % (who, n - 1),
             "%d × %d = %d counts each %s twice, once for each person." % (n, n - 1, n * (n - 1), "handshake" if kind == "hands" else "game"),
             "So there are %d × %d ÷ 2 = %d." % (n, n - 1, ans)]
    thing = "handshake" if kind == "hands" else "game"
    beats = [
        beat("%d %ss, and every pair meets exactly once. How many %ss is that?" % (n, who, thing),
             W("g", "%d %ss, every pair once" % (n, who), tone="given", label=True)),
        beat("Start with one %s. How many others does that %s meet?" % (who, who),
             ask=choose(str(n - 1), [str(n), str(n + 1)], "Nobody meets themselves, so each %s meets the other %d." % (who, n - 1))),
        beat("Each of the %d %ss meets %d others. That looks like %d times %d." % (n, who, n - 1, n, n - 1),
             W("a", "%d × %d = %d" % (n, n - 1, n * (n - 1)))),
        beat("But when Riya meets Arjun, that is the same %s as Arjun meeting Riya. So every %s was counted twice." % (thing, thing),
             W("b", "each %s counted twice" % thing, label=True)),
        beat("So we halve it. All in one line:", W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
        beat("Check another way. The first %s meets %d new people, the next one fewer, and so on down to 1. Adding %d down to 1 also gives %d." % (
            who, n - 1, n - 1, ans), W("c", "1 + 2 + ... + %d = %d" % (n - 1, ans), label=True)),
        beat("So there are %d %ss. Count from one person, multiply, then halve, because every pair was counted twice." % (ans, thing)),
    ]
    return Q("handshakes" if kind == "hands" else "round-robin", level, q, (str(ans), "Yes! %d × %d ÷ 2 = %d." % (n, n - 1, ans)),
             wrong, hints, steps, beats, board="expr")


# ── P8: squares in a grid ────────────────────────────────────────────────────

def p8(rng, level, i):
    n = [4, 5, 3, 6, 8][i % 5] if level != "Easy" else 3
    sq = [k * k for k in range(n, 0, -1)]
    ans = sum(sq)
    # Second way: count every position of every size.
    brute = sum((n - s + 1) ** 2 for s in range(1, n + 1))
    assert brute == ans
    what = "a chessboard (8 by 8)" if n == 8 else "a %d by %d grid of small squares" % (n, n)
    q = "How many squares of all sizes are there in %s?" % what
    wrong = [
        slip("%d × %d" % (n, n), "That counts only the smallest squares: {sum}. Bigger squares are made of several small ones."),
        slip(" + ".join(str(x) for x in sq[:-1]), "That leaves out the whole grid itself, which is a square too: {sum}."),
        slip(" + ".join(str(x) for x in sq[:-2] + sq[-1:]), "That leaves out the %d squares of size %d by %d: {sum}. Count every size from 1 by 1 up to %d by %d." % (
            sq[-2], n - 1, n - 1, n, n)),
    ]
    hints = ["Count the 1 by 1 squares, then the 2 by 2 squares, and so on.",
             "A %d by %d grid has %d squares of size 1 by 1. How many of size 2 by 2?" % (n, n, n * n),
             "A similar one: a 2 by 2 grid has 4 small squares and 1 big one, 5 in all."]
    expr_t = " + ".join(str(s) for s in sq)
    steps = ["Size 1 by 1: %d × %d = %d. Size 2 by 2: %d × %d = %d." % (n, n, n * n, n - 1, n - 1, (n - 1) ** 2),
             "The counts go down through the square numbers: %s." % ", ".join(str(s) for s in sq),
             "Total: %s = %d." % (expr_t, ans)]
    beats = [
        beat("We must count every square in %s, small and big." % what,
             W("g", "%d by %d grid.  All squares = ?" % (n, n), tone="given", label=True)),
        beat("The smallest squares first. There are %d rows of %d, so %d of them." % (n, n, n * n),
             W("a", "1 by 1: %d × %d = %d" % (n, n, n * n), label=True)),
        beat("Now the 2 by 2 squares. How many places can one sit in a row?",
             ask=choose(str(n - 1), [str(n), str(n - 2) if n > 3 else str(n + 1)],
                        "A 2 by 2 square covers two columns, so it can start in the first %d columns only." % (n - 1))),
        beat("It can start in %d places along and %d places down, so there are %d of them." % (n - 1, n - 1, (n - 1) ** 2),
             W("b", "2 by 2: %d × %d = %d" % (n - 1, n - 1, (n - 1) ** 2), label=True)),
        beat("Each bigger size fits one place fewer each way. So the counts are the square numbers, down to 1 for the whole grid.",
             W("l", "counts: %s" % ", ".join(str(s) for s in sq), label=True)),
        beat("Add them all up.", W("ans", "%s = %d" % (expr_t, ans), tone="answer"), MARK("ans", str(ans))),
        beat("So there are %d squares. Remember: count size by size, and do not forget the whole grid itself." % ans),
    ]
    return Q("count-squares", level, q, (str(ans), "Yes! %s = %d squares." % (expr_t, ans)), wrong, hints, steps, beats, board="expr")


PLAN = [
    (p1, ["Medium", "Hard", "Medium", "Hard", "Medium", "Hard", "Medium"]),
    (p2, ["Easy", "Medium", "Medium", "Hard", "Medium", "Hard", "Medium", "Hard"]),
    (p2b, ["Hard", "Medium", "Hard", "Hard"]),
    (p3, ["Medium", "Hard", "Hard", "Medium", "Hard", "Hard", "Medium"]),
    (p4, ["Easy", "Medium", "Hard", "Medium", "Medium", "Hard", "Easy", "Hard"]),
    (p5, ["Medium", "Medium", "Hard", "Medium", "Easy", "Hard", "Hard"]),
    (p6, ["Medium", "Hard", "Medium", "Hard", "Hard", "Medium", "Hard"]),
    (p7, ["Medium", "Medium", "Hard", "Hard", "Medium", "Hard"]),
    (p8, ["Medium", "Hard", "Easy", "Hard"]),
]
