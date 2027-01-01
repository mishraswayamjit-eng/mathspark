"""Grade 4 Operations & BODMAS: new exam-style questions (writer A, Release 4.1).

Question types (modelled on the kinds the real papers ask, not their text or numbers):
  bodmas_plain     BODMAS with three or four operations, no brackets
  bodmas_brackets  BODMAS with brackets ( ), [ ] and { }
  bracket_where    where must one pair of brackets go to make the sum true
  signs_insert     which signs go in the boxes to make the sum true
  common_number    the same number in every product: count how many of it (11 × 7 + 13 × 7 − ...)
  dozen_gross      dozens, scores and gross: how many articles or boxes
  gross_cost       the cost of a gross (or dozens) is given: the cost of some articles
  divide_back      a number divided by a gives q: the same number divided by b
  gap_subtract     what must be taken from the sum of two numbers to leave a third
  compare_sign     which sign, <, > or =, goes between two expressions
"""
import expr as E
from lib import ANS, ANSM, ASK, B, BOX, CIRC, GIVEN, GIVENM, LB, Q, STRIKE, UL, W, money, pick, similar

TOPIC = "gr4_operations"

OPWORD = {"+": "plus", "−": "minus", "×": "times", "÷": "divided by"}


def say_expr(text):
    """An expression in words, for the teacher."""
    s = text
    for k, v in OPWORD.items():
        s = s.replace(" %s " % k, " %s " % v)
    s = s.replace("(", "").replace(")", "").replace("[", "").replace("]", "").replace("{", "").replace("}", "")
    return s


def bodmas_wrongs(expr, ans):
    """Three wrong choices from named slips."""
    st, _ = E.whole_steps(expr)
    cands = []
    v = E.slip(expr, "ltr")
    if v is not None:
        cands.append((v, "%d comes from working strictly from left to right. Times and divide must be done before plus and minus." % v))
    v = E.slip(expr, "addfirst")
    if v is not None:
        cands.append((v, "%d comes from adding or taking away before multiplying or dividing. Times and divide come first." % v))
    if any(c in expr for c in "([{"):
        v = E.slip(expr, "nobrackets")
        if v is not None:
            cands.append((v, "%d comes from ignoring the brackets. Whatever is inside a bracket must be worked out first." % v))
    little, _, _ = st[-1]
    a, op, b = little.split(" ")
    a, b = int(a), int(b)
    if len(st) > 1:
        cands.append((a, "%d is what you have just before the last step. %s is still to do." % (a, little)))
    swap = {"+": a - b, "−": a + b, "×": a + b, "÷": a - b}[op]
    if swap >= 0:
        cands.append((swap, "The last step is %s, so it is %s, not %d." % (little, OPWORD[op], swap)))
    cands.append((ans + 10, "Check each step again: one sum has slipped by 10."))
    cands.append((ans + 2, "Check each step again: one sum is a little out."))
    out = []
    for v, note in cands:
        if v != ans and v not in [x for x, _ in out] and v >= 0:
            out.append((v, note))
    return out[:3]


def bodmas_lesson(key, expr, ans, first_others, closing):
    st, _ = E.whole_steps(expr)
    beats = [B(pick(key, ["Here is our sum. We follow the order rules: brackets first, then times and divide, then plus and minus.",
                          "Let's work this out the careful way: brackets first, then times and divide, and plus and minus last."]),
               GIVENM("q", expr))]
    first, v1, after1 = st[0]
    beats.append(ASK(key, "Which part do we work out first?", first, first_others,
                     "Brackets go first. After them, times and divide go before plus and minus."))
    line_id = [0]

    def nid():
        line_id[0] += 1
        return "s%d" % line_id[0]

    # Group the steps two to a beat so the lesson stays short.
    rest = st[:-1]
    i = 0
    while i < len(rest):
        chunk = rest[i:i + 2]
        ops = []
        says = []
        for little, v, after in chunk:
            ops.append(W(nid(), "%s = %d" % (little, v)))
            says.append("%s is %d." % (say_expr(little), v))
        ops.append(W(nid(), chunk[-1][2]))
        beats.append(B(" ".join(says) + pick(key + str(i), [" The new line is shorter.", " We write what is left.", " Now the sum is shorter."]), *ops))
        i += 2
    little, v, _ = st[-1]
    beats.append(B("Last step: %s is %d. That is our answer." % (say_expr(little), ans),
                   ANSM("ans", "%s = %d" % (little, ans)), CIRC("ans", str(ans))))
    beats.append(B(closing))
    return beats


def bodmas_plain(expr, diff):
    st, ans = E.whole_steps(expr)
    key = "bp" + expr
    wrong = bodmas_wrongs(expr, ans)
    toks = expr.split(" ")
    left_pair = " ".join(toks[0:3])
    first = st[0][0]
    others = [p for p in (left_pair, " ".join(toks[-3:]), " ".join(toks[2:5])) if p != first][:2]
    text = pick(key, ["Use BODMAS to find the value of %s." % expr, "What is the value of %s?" % expr, "Simplify: %s" % expr])
    hints = [
        "BODMAS: brackets first, then division and multiplication, then addition and subtraction.",
        "Do every × and ÷ first, from left to right. Then do + and − from left to right.",
        similar([ans], "A similar one: 6 + 4 × 5 − 8 ÷ 2 = 6 + 20 − 4 = 22.", "A similar one: 9 + 3 × 4 − 6 ÷ 3 = 9 + 12 − 2 = 19."),
    ]
    steps = []
    muls = [s for s in st if "×" in s[0] or "÷" in s[0]]
    if muls:
        steps.append(("Times and divide first: %s." % ", ".join("%s = %d" % (l, v) for l, v, _ in muls), ""))
        steps.append(("Now the sum is %s." % muls[-1][2], ""))
    steps.append(("Then plus and minus from left to right: %s = %d." % (muls[-1][2] if muls else expr, ans), ""))
    beats = bodmas_lesson(key, expr, ans, others, "Remember: times and divide before plus and minus, and work from the left. Your turn next!")
    return Q("bodmas_plain", diff, text, ans, wrong, "Yes! Following BODMAS gives %d." % ans, hints, steps, beats)


def bodmas_brackets(expr, diff):
    st, ans = E.whole_steps(expr)
    key = "bb" + expr
    wrong = bodmas_wrongs(expr, ans)
    first = st[0][0]
    toks = expr.replace("(", "( ").replace(")", " )").replace("[", "[ ").replace("]", " ]").replace("{", "{ ").replace("}", " }").split()
    nums = [t for t in toks if t.isdigit()]
    ops = [t for t in toks if t in E.OPS]
    left_pair = "%s %s %s" % (nums[0], ops[0], nums[1])
    others = [p for p in (left_pair, "%s %s %s" % (nums[-2], ops[-1], nums[-1]), "%s %s %s" % (nums[1], ops[1], nums[2])) if p != first]
    others = list(dict.fromkeys(others))[:2]
    text = pick(key, ["Simplify: %s" % expr, "Find the value of %s." % expr, "Use BODMAS to simplify %s." % expr])
    hints = [
        "Start with the innermost bracket and work outwards.",
        "Inside each bracket, still do × and ÷ before + and −.",
        similar([ans], "A similar one: 50 − [4 × (3 + 2)] = 50 − [4 × 5] = 50 − 20 = 30.",
                "A similar one: 40 − [3 × (2 + 4)] = 40 − [3 × 6] = 40 − 18 = 22."),
    ]
    steps = []
    # The working in at most three steps: each gives its little sums and the line that is left.
    k = len(st) - 1
    half = (k + 1) // 2
    for chunk in (st[:half], st[half:k]):
        if chunk:
            steps.append(("%s, so it becomes %s." % (", ".join("%s = %d" % (l, v) for l, v, _ in chunk), chunk[-1][2]), ""))
    steps.append(("Finally %s = %d." % (st[-1][0], ans), ""))
    beats = bodmas_lesson(key, expr, ans, others,
                          "So: innermost bracket first, and inside every bracket times and divide still go before plus and minus.")
    return Q("bodmas_brackets", diff, text, ans, wrong, "Yes! Working from the innermost bracket outwards gives %d." % ans, hints, steps, beats)


# ── bracket_where ───────────────────────────────────────────────────────────

def bracket_where(nums, ops, target, good, bad, diff):
    """nums a b c d, ops o1 o2 o3; good is (i, j): brackets round nums[i..j]. bad: three other (i, j)."""
    def build(i, j):
        parts = []
        for k, n in enumerate(nums):
            s = str(n)
            if k == i:
                s = "(" + s
            if k == j:
                s = s + ")"
            parts.append(s)
            if k < len(ops):
                parts.append(ops[k])
        return " ".join(parts)

    def inside(i, j):
        parts = []
        for k in range(i, j + 1):
            parts.append(str(nums[k]))
            if k < j:
                parts.append(ops[k])
        return "(" + " ".join(parts) + ")"

    plain = " ".join(sum([[str(n), ops[k]] if k < len(ops) else [str(n)] for k, n in enumerate(nums)], []))
    full = build(*good)
    st, v = E.whole_steps(full)
    target = v if target is None else target
    assert v == target
    vals = {}
    for ij in bad:
        vals[ij] = E.slip(build(*ij), "bodmas")
        assert vals[ij] != target, (ij, vals[ij])
    key = "bw" + plain
    opts = [inside(*good)] + [inside(*ij) for ij in bad]
    wrong = []
    for ij in bad:
        v2 = vals[ij]
        if v2 is None:
            note = "With the bracket round %s, a step would go below zero or not share out evenly, so it cannot give %d." % (inside(*ij)[1:-1], target)
        else:
            note = "With the bracket round %s, the value is %d, not %d." % (inside(*ij)[1:-1], v2, target)
        wrong.append((inside(*ij), note))
    none_v = E.value(plain)
    text = "Where must one pair of brackets be put to make this true?  %s = %d" % (plain, target)
    hints = [
        "Try each choice: put the bracket in, work it out with BODMAS, and see which gives %d." % target,
        "Without brackets the value is %d. Think about which part must be worked out first to change it." % none_v,
        "A similar one: to make 2 × 3 + 4 come to 14, the bracket goes round 3 + 4, because 2 × (3 + 4) = 2 × 7 = 14.",
    ]
    steps = [
        ("Without a bracket, %s = %d, which is not %d." % (plain, none_v, target), ""),
        ("With the bracket round %s: %s = %d." % (inside(*good)[1:-1], full, target), ""),
        ("So the bracket goes round %s." % inside(*good)[1:-1], ""),
    ]
    ns = E.whole_steps(plain)[0]
    beats = [
        B("This sum should come to %d. As it stands, it does not. One pair of brackets will fix it, and we must find where it goes." % target,
          LB("q", "%s = %d" % (plain, target), "given")),
        B("First, with no bracket, following the order rules, it comes to %d. That is not %d." % (none_v, target),
          W("n1", "%s = %d" % (plain, none_v))),
        ASK(key, "Which bracket makes the sum come to %d?" % target, inside(*good), [inside(*ij) for ij in bad[:2]],
            "Try each one: work out the bracket first, then the rest. Only one gives %d." % target),
    ]
    beats.append(B("Try it. Put the bracket in, and work it out: bracket first.", W("t", full), BOX("t", inside(*good))))
    for idx in range(0, len(st) - 1, 2):
        chunk = st[idx:idx + 2]
        ops_ = [W("t%d" % (idx + j), "%s = %d" % (l, vv)) for j, (l, vv, _) in enumerate(chunk)]
        beats.append(B(" ".join("%s is %d." % (say_expr(l), vv) for l, vv, _ in chunk), *ops_))
    l, vv, _ = st[-1]
    beats.append(B("And %s is %d. That is the number we wanted!" % (say_expr(l), vv), W("tz", "%s = %d" % (l, vv))))
    beats.append(B("So the bracket goes round %s." % say_expr(inside(*good)[1:-1]), ANS("ans", "%s = %d" % (full, target)), CIRC("ans", inside(*good))))
    beats.append(B("The key idea: a bracket makes its part happen first. Try each place, and check with the order rules."))
    return Q("bracket_where", diff, text, inside(*good), wrong, "Yes! %s = %d." % (full, target), hints, steps, beats,
             answer_check=lambda o, nums=nums, ops=ops, target=target, opts=opts, bad=bad, good=good: _bw_check(o, opts, [good] + list(bad), build, target))


def _bw_check(o, opts, ijs, build, target):
    ij = ijs[opts.index(o)]
    return E.slip(build(*ij), "bodmas") == target


# ── signs_insert ────────────────────────────────────────────────────────────

def signs_insert(nums, good, bad, target, diff):
    def build(signs):
        parts = [str(nums[0])]
        for s, n in zip(signs, nums[1:]):
            parts += [s, str(n)]
        return " ".join(parts)

    full = build(good)
    st, v = E.whole_steps(full)
    target = v if target is None else target
    assert v == target
    for b in bad:
        assert E.slip(build(b), "bodmas") != target, b
    key = "si" + full
    boxes = " □ ".join(str(n) for n in nums)
    text = "Which signs, in this order, go in the boxes to make this true?  %s = %d" % (boxes, target)
    show = lambda signs: " ".join(signs)
    wrong = []
    for b in bad:
        vb = E.slip(build(b), "bodmas")
        if vb is None:
            wrong.append((show(b), "With %s a step would go below zero or not share out evenly, so it cannot make %d." % (show(b), target)))
        else:
            wrong.append((show(b), "With these signs, %s = %d, not %d." % (build(b), vb, target)))
    hints = [
        "Put each choice of signs into the boxes and work the sum out with BODMAS.",
        "Remember that × and ÷ are done before + and −, wherever they sit.",
        "A similar one: 4 □ 2 □ 3 = 10 works with + and ×, because 4 + 2 × 3 = 4 + 6 = 10.",
    ]
    steps = [
        ("Try %s: %s." % (show(good), full), ""),
        ("%s = %d, then %s = %d." % (st[0][0], st[0][1], " ".join(st[0][2].split()), target), ""),
        ("So the signs are %s." % show(good), ""),
    ]
    beats = [
        B("Three empty boxes, and each one needs a sign. The finished sum must equal %d. We test the choices one at a time." % target,
          LB("q", "%s = %d" % (boxes, target), "given")),
    ]
    b0 = bad[0]
    vb0 = E.slip(build(b0), "bodmas")
    if vb0 is not None:
        beats.append(B("Try %s first. Following the order rules, that comes to %d, not %d. So it is out." % (" then ".join(OPWORD[s] for s in b0), vb0, target),
                       W("x1", "%s = %d" % (build(b0), vb0))))
    else:
        beats.append(B("Try %s first. One step would not work out evenly, so it is out." % " then ".join(OPWORD[s] for s in b0),
                       LB("x1", build(b0)), STRIKE("x1", build(b0))))
    beats.append(B("Now try %s." % " then ".join(OPWORD[s] for s in good), W("t", full)))
    beats.append(ASK(key, "Which part do we work out first?", st[0][0],
                     [p for p in ("%d %s %d" % (nums[0], good[0], nums[1]), "%d %s %d" % (nums[-2], good[-1], nums[-1])) if p != st[0][0]][:2] or ["%d %s %d" % (nums[0], good[0], nums[1])],
                     "Times and divide go before plus and minus."))
    for idx in range(0, len(st) - 1, 2):
        chunk = st[idx:idx + 2]
        beats.append(B(" ".join("%s is %d." % (say_expr(l), vv) for l, vv, _ in chunk),
                       *[W("t%d" % (idx + j), "%s = %d" % (l, vv)) for j, (l, vv, _) in enumerate(chunk)]))
    l, vv, _ = st[-1]
    beats.append(B("And %s is %d. That is the number we wanted! So the signs are %s." % (say_expr(l), vv, " then ".join(OPWORD[s] for s in good)),
                   W("tz", "%s = %d" % (l, vv)), ANSM("ans", "%s = %d" % (full, target)), CIRC("ans", str(target))))
    beats.append(B("When you test signs, always follow the order rules: times and divide before plus and minus."))
    opts = [show(good)] + [show(b) for b in bad]
    return Q("signs_insert", diff, text, show(good), wrong, "Yes! %s = %d." % (full, target), hints, steps, beats,
             answer_check=lambda o: E.slip(build(o.split(" ")), "bodmas") == target)


# ── common_number ───────────────────────────────────────────────────────────

def common_number(m, terms, diff):
    """terms: list of (sign, k, side) : sign '+'/'−', k the count, side 'L' (k × m) or 'R' (m × k)."""
    parts = []
    for i, (sg, k, side) in enumerate(terms):
        t = "%d × %d" % (k, m) if side == "L" else "%d × %d" % (m, k)
        parts.append(t if i == 0 else "%s %s" % (sg, t))
    expr = " ".join(parts)
    count = sum(k if sg == "+" else -k for sg, k, _ in terms)
    ans = count * m
    assert E.eval_python(expr) == ans and ans > 0
    _, ans2 = E.whole_steps(expr)
    assert ans2 == ans
    key = "cn" + expr
    all_plus = sum(k for _, k, _ in terms) * m
    wrong = [
        (all_plus, "%d adds every part, but one part has a minus in front: it is taken away." % all_plus),
        (count, "%d is how many %ds there are. One more step: multiply by %d." % (count, m, m)),
        (ans + m, "Count the %ds again: this is one %d too many." % (m, m)),
    ]
    text = pick(key, ["%s = ?" % expr, "Find the value of %s." % expr])
    hints = [
        "Look for a number that is in every part.",
        "Each part is some lots of %d. Count the lots: add the plus parts and take away the minus part." % m,
        "A similar one: 5 × 3 + 7 × 3 − 2 × 3 = (5 + 7 − 2) × 3 = 10 × 3 = 30.",
    ]
    counts = " ".join(("%d" % k) if i == 0 else ("%s %d" % (sg, k)) for i, (sg, k, _) in enumerate(terms))
    steps = [
        ("Every part has %d in it, so count the lots of %d: %s = %d." % (m, m, counts, count), ""),
        ("So the value is %d × %d = %d." % (count, m, ans), "%d \\times %d = %d" % (count, m, ans)),
    ]
    minus = [k for sg, k, _ in terms if sg == "−"]
    beats = [
        B("Several times sums joined by plus and minus. We could work out each one. But first, look closely. Which number keeps coming back?",
          GIVENM("q", expr)),
        B("Every part has a %d. So each part is just a number of %ds." % (m, m), *[UL("q", str(m), i + 1) for i in range(0)]),
        ASK(key, "So we can simply count the %ds. But careful: one lot is taken away. Which one?" % m, "the %d lots" % minus[0],
            ["none of them", "the %d lots" % terms[0][1]] if terms[0][1] != minus[0] else ["none of them", "the %d lots" % terms[1][1]],
            "Look at the sign in front of each part. The part with a minus in front is taken away."),
    ]
    run = terms[0][1]
    ops = []
    says = []
    for j, (sg, k, _) in enumerate(terms[1:]):
        nxt = run + k if sg == "+" else run - k
        ops.append(W("c%d" % j, "%d %s %d = %d" % (run, sg, k, nxt)))
        says.append("%s %d gives %d." % ("Add" if sg == "+" else "Take away", k, nxt))
        run = nxt
    beats.append(B("Start with %d. %s So there are %d lots of %d altogether." % (terms[0][1], " ".join(says), count, m), *ops[:5]))
    beats.append(B("%d lots of %d is %d." % (count, m, ans), ANSM("ans", "%d × %d = %d" % (count, m, ans)), CIRC("ans", str(ans))))
    prods = [k * m for _, k, _ in terms]
    long_ = " ".join(("%d" % p) if i == 0 else ("%s %d" % (terms[i][0], p)) for i, p in enumerate(prods))
    beats.append(B("Let us check the long way. The products are %s. Work them out from the left, and we reach %d again." % (long_.replace("−", "minus").replace("+", "plus"), ans),
                   W("p", "%s = %d" % (long_, ans))))
    beats.append(B("So when the same number sits in every part, count how many of it you have. And watch for the minus: that part is taken away."))
    return Q("common_number", diff, text, ans, wrong, "Yes! %d lots of %d make %d." % (count, m, ans), hints, steps, beats)


# ── dozen_gross ─────────────────────────────────────────────────────────────

def dozen_gross(kind, a, b, diff):
    """kind 'gross_boxes': a gross packed in boxes of b dozen; 'mix': a dozen and b score, how many in all;
    'quarter': a and a quarter dozen; 'give': a gross, b dozen given away, how many left."""
    key = "dg%s%d_%d" % (kind, a, b)
    if kind == "gross_boxes":
        total = a * 144
        ans = total // (12 * b)
        assert ans * 12 * b == total and a * 12 // b == ans
        text = "A shopkeeper buys %d gross of pencils. He packs them in boxes of %s. How many boxes does he fill?" % (a, "one dozen" if b == 1 else "%d dozen" % b)
        wrong = [(total, "%d is the number of pencils. The question asks for boxes." % total),
                 (a * 12, "%d is the number of dozens. Each box holds %d dozen." % (a * 12, b) if b > 1 else "%d is right only if a gross were 10 dozen." % (a * 12)),
                 (a * 10 // b if a * 10 % b == 0 and a * 10 // b != ans else ans + 12, "A gross is 12 dozen, not 10 dozen." if a * 10 % b == 0 else "Count again: a gross is 12 dozen.")]
        if b == 1:
            wrong[1] = (a * 10, "%d takes a gross as 10 dozen. A gross is 12 dozen." % (a * 10))
            wrong[2] = (a * 144 // 10 if a * 144 % 10 == 0 else ans + 12, "Count again: a gross is 12 dozen, and each box holds one dozen.")
        lines = [("1 gross = 12 dozen", True), ("%d × 12 = %d" % (a, a * 12), False)]
        if b > 1:
            lines.append(("%d ÷ %d = %d" % (a * 12, b, ans), False))
        steps = [("1 gross = 12 dozen, so %d gross = %d × 12 = %d dozen." % (a, a, a * 12), "%d \\times 12 = %d" % (a, a * 12))]
        if b > 1:
            steps.append(("Each box holds %d dozen, so %d ÷ %d = %d boxes." % (b, a * 12, b, ans), "%d \\div %d = %d" % (a * 12, b, ans)))
        else:
            steps.append(("Each box holds one dozen, so he fills %d boxes." % ans, ""))
        unit_ans = "%d boxes" % ans
    elif kind == "mix":
        ans = a * 12 + b * 20
        assert ans == 12 * a + 20 * b
        text = "Raju buys %d dozen bananas and Seema buys %d score bananas. How many bananas do they buy altogether?" % (a, b)
        wrong = [(a * 12 + b * 12, "This counts a score as 12. A score is 20."),
                 (a * 10 + b * 20, "This counts a dozen as 10. A dozen is 12."),
                 (a + b, "%d is the number of dozens and scores together. Change each to bananas first." % (a + b))]
        lines = [("1 dozen = 12, 1 score = 20", True), ("%d × 12 = %d" % (a, a * 12), False), ("%d × 20 = %d" % (b, b * 20), False)]
        steps = [("%d dozen = %d × 12 = %d bananas." % (a, a, a * 12), ""), ("%d score = %d × 20 = %d bananas." % (b, b, b * 20), ""),
                 ("Altogether %d + %d = %d bananas." % (a * 12, b * 20, ans), "%d + %d = %d" % (a * 12, b * 20, ans))]
        unit_ans = "%d bananas" % ans
    elif kind == "give":
        total = a * 144
        ans = total - b * 12
        assert ans == (a * 12 - b) * 12
        text = "A box has %d gross of buttons. %d dozen buttons are used. How many buttons are left?" % (a, b)
        wrong = [(a * 12 - b, "%d is the number of dozens left. Change dozens to buttons: multiply by 12." % (a * 12 - b)),
                 (a * 100 - b * 12, "This takes a gross as 100. A gross is 144."),
                 (total - b, "This takes away %d buttons, but %d dozen were used." % (b, b))]
        lines = [("1 gross = 144", True), ("%d × 144 = %d" % (a, total), False), ("%d × 12 = %d" % (b, b * 12), False)]
        steps = [("%d gross = %d × 144 = %d buttons." % (a, a, total), ""), ("%d dozen = %d × 12 = %d buttons." % (b, b, b * 12), ""),
                 ("Left: %d − %d = %d buttons." % (total, b * 12, ans), "%d - %d = %d" % (total, b * 12, ans))]
        unit_ans = "%d buttons" % ans
    else:
        raise ValueError(kind)
    hints = [
        "1 dozen = 12, 1 score = 20 and 1 gross = 12 dozen = 144.",
        "Change every amount to the same unit before you add, take away or share.",
        similar([ans], "A similar one: 2 gross = 2 × 144 = 288 things.", "A similar one: 3 dozen and 2 score = 36 + 40 = 76 things."),
    ]
    beats = [B(pick(key, ["Here is our story.", "Let's read the story."]), GIVEN("q", text if len(text) <= 60 else _short(kind, a, b)))]
    if kind == "mix":
        beats.append(ASK(key, "First, the units. How many is a dozen, and how many is a score?", "12 and 20", ["10 and 20", "12 and 24"],
                         "A dozen is twelve, and a score is twenty."))
    else:
        beats.append(ASK(key, "First, what is a gross?", "12 dozen", ["10 dozen", "100"], "A gross is twelve dozen: twelve lots of twelve."))
    for i, (t, lab) in enumerate(lines):
        op = LB("l%d" % i, t) if lab else W("l%d" % i, t)
        nums = t
        beats.append(B("%s." % say_expr(t).replace(" = ", " is ").replace(",", ", and"), op))
    last = steps[-1][1] or steps[-1][0]
    if kind == "mix":
        beats.append(B("Add them: %d plus %d is %d." % (a * 12, b * 20, ans), ANSM("ans", "%d + %d = %d" % (a * 12, b * 20, ans)), CIRC("ans", str(ans))))
    elif kind == "give":
        beats.append(B("Take away the used ones: %d minus %d is %d." % (total, b * 12, ans), ANSM("ans", "%d − %d = %d" % (total, b * 12, ans)), CIRC("ans", str(ans))))
    else:
        beats[-1]["board"] = beats[-1].get("board", []) + [ANS("ans", unit_ans), CIRC("ans", unit_ans)]
        beats[-1]["say"] += " So the answer is %s." % unit_ans
    beats.append(B("Change everything to the same unit first. Then the sum is easy."))
    if len(beats) < 6:
        beats.insert(1, B("Dozens, scores and gross are ways of counting in groups. We will turn them into single things."))
    return Q("dozen_gross", diff, text, unit_ans.split(" ")[0], wrong, "Yes! That is %s." % unit_ans, hints, steps, beats)


def _short(kind, a, b):
    return {"gross_boxes": "%d gross of pencils. Boxes of %d dozen." % (a, b), "mix": "%d dozen and %d score bananas" % (a, b),
            "give": "%d gross of buttons. %d dozen used." % (a, b)}[kind]


# ── gross_cost ──────────────────────────────────────────────────────────────

def gross_cost(group, n_group, cost, n, item, diff):
    """group 'gross' (144) or 'dozen' (n_group dozen); cost of the group; cost of n items."""
    size = 144 * n_group if group == "gross" else 12 * n_group
    each = cost // size
    assert each * size == cost
    ans = each * n
    assert ans * size == cost * n
    key = "gc%s%d_%d_%d" % (group, n_group, cost, n)
    gword = ("%d gross" % n_group if n_group > 1 else "1 gross") if group == "gross" else "%d dozen" % n_group
    if group == "gross":
        text = "%s of %s costs %s. What is the cost of %d %s?" % (gword[0].upper() + gword[1:], item, money(cost), n, item)
    else:
        text = "%s %s cost %s. What is the cost of %d %s?" % ("A dozen" if n_group == 1 else gword[0].upper() + gword[1:], item, money(cost), n, item)
    wrong = [(money(cost * n // (size // 12 * 10)) if cost * n % (size // 12 * 10) == 0 else money(ans + each * 12),
              "This takes a dozen as 10. A dozen is 12." if cost * n % (size // 12 * 10) == 0 else "This is the cost of 12 more %s than asked." % item),
             (money(each), "%s is the cost of one. Multiply by %d." % (money(each), n)),
             (money(ans - each), "This is the cost of one fewer than %d." % n)]
    hints = [
        "First find how many %s there are in %s." % (item, gword),
        "Find the cost of one, then multiply by %d." % n,
        similar([ans, each], "A similar one: if 1 dozen pens cost ₹60, one pen costs ₹5 and 7 pens cost ₹35.",
                "A similar one: if 1 dozen pens cost ₹48, one pen costs ₹4 and 9 pens cost ₹36."),
    ]
    steps = [
        ("%s = %d %s." % (gword, size, item), ""),
        ("One costs %s ÷ %d = %s." % (money(cost), size, money(each)), "%d \\div %d = %d" % (cost, size, each)),
        ("So %d cost %d × %s = %s." % (n, n, money(each), money(ans)), "%d \\times %d = %d" % (n, each, ans)),
    ]
    beats = [
        B("%s %s cost %d rupees. We need the cost of %d of them." % (gword[0].upper() + gword[1:], item, cost, n),
          LB("q", "%s cost %d rupees" % (gword, cost), "given"), LB("q2", "%d %s cost ?" % (n, item))),
        ASK(key, "How many %s is %s?" % (item, gword), size, [size // 12 * 10, size + 12] if size // 12 * 10 != size + 12 else [size - 12, size + 12],
            "A dozen is twelve, and a gross is twelve dozen."),
        B("That is %d %s." % (size, item), W("g", "%d × %d = %d" % (size // 12 if group == "dozen" else n_group * 12, 12, size))
          if size != 12 else LB("g", "1 dozen = 12 %s" % item)),
        B("Next, the cost of one: %d divided by %d. Think in times: %d times %d is %d. So one costs %d rupees." % (cost, size, size, each, cost, each),
          W("e", "%d × %d = %d" % (size, each, cost)), CIRC("e", str(each), 1 if str(each) not in str(size) else 2)),
        ASK(key + "m", "Now %d %s at %d rupees each. Which sum do we need?" % (n, item, each), "%d × %d" % (n, each), ["%d + %d" % (n, each), "%d ÷ %d" % (cost, n)],
            "Each of the %d costs %d rupees. So we need %d lots of %d." % (n, each, n, each)),
        B("%d times %d is %d. So %d %s cost %d rupees." % (n, each, ans, n, item, ans), ANSM("ans", "%d × %d = %d" % (n, each, ans)), CIRC("ans", str(ans))),
        B("The key idea: find the cost of one first, then multiply."),
    ]
    return Q("gross_cost", diff, text, money(ans), wrong, "Yes! One costs %s, so %d cost %s." % (money(each), n, money(ans)), hints, steps, beats)


# ── divide_back ─────────────────────────────────────────────────────────────

def divide_back(a, q, r, b, diff):
    n = a * q + r
    ans, rem = divmod(n, b)
    assert rem == 0 and ans * b == n
    key = "db%d_%d_%d_%d" % (a, q, r, b)
    if r:
        text = "When a number is divided by %d, the quotient is %d and the remainder is %d. What is the quotient when the same number is divided by %d?" % (a, q, r, b)
    else:
        text = "A number divided by %d gives %d, with nothing left over. What do you get when the same number is divided by %d?" % (a, q, b)
    wrong = [(a * q // b if (a * q) % b == 0 and a * q // b != ans else ans + 1, "This forgets the remainder %d. The number is %d × %d + %d." % (r, a, q, r) if r else "Count again: this is one more than the answer."),
             (q * a, "%d is the number itself. One more step: divide it by %d." % (q * a + r, b) if r == 0 else "%d leaves out the remainder and stops before dividing by %d." % (q * a, b)),
             (q + a, "%d adds %d and %d. To find the number, multiply the divisor by the quotient." % (q + a, a, q))]
    if r:
        wrong[1] = (n, "%d is the number itself. One more step: divide it by %d." % (n, b))
    hints = [
        "First find the number: divisor × quotient + remainder.",
        "Then divide that number by %d." % b,
        "A similar one: a number ÷ 5 gives 7 remainder 2, so the number is 5 × 7 + 2 = 37, and 37 ÷ 37 = 1.",
    ]
    steps = [("The number is %d × %d%s = %d." % (a, q, (" + %d" % r) if r else "", n), ""),
             ("%d ÷ %d = %d." % (n, b, ans), "%d \\div %d = %d" % (n, b, ans))]
    beats = [
        B("A mystery number is divided by %d. We get %d%s. Then the same number is divided by %d. What do we get?" % (a, q, (", with %d left over" % r) if r else "", b),
          LB("q", "? ÷ %d = %d%s" % (a, q, (" remainder %d" % r) if r else ""), "given"), LB("q2", "? ÷ %d = ?" % b)),
        ASK(key, "First we must find the mystery number. How?", "%d × %d%s" % (a, q, (" + %d" % r) if r else ""),
            ["%d ÷ %d" % (q, a) if q % a == 0 else "%d − %d" % (q, a) if q > a else "%d + %d" % (q, a), "%d + %d" % (a, q) if q % a == 0 or q > a else "%d × %d" % (a + 1, q)],
            "Dividing gave %d. To go back, we do the opposite of dividing, which is multiplying%s." % (q, ", and then we put back what was left over" if r else "")),
        B("Times undoes divide. %d times %d is %d.%s" % (a, q, a * q, (" Add the %d left over, and the number is %d." % (r, n)) if r else ""),
          W("n1", "%d × %d = %d" % (a, q, a * q)), *( [W("n2", "%d + %d = %d" % (a * q, r, n))] if r else [])),
        B("The mystery number is %d. Now we divide it by %d." % (n, b), LB("d", "%d ÷ %d = ?" % (n, b))),
        B("Think in times: %d times what makes %d? %d times %d is %d." % (b, n, b, ans, n), W("d1", "%d × %d = %d" % (b, ans, n))),
        B("So the answer is %d." % ans, ANSM("ans", "%d ÷ %d = %d" % (n, b, ans)), CIRC("ans", str(ans))),
        B("Careful with the trap. Do not just mix up the numbers. Find the mystery number first, and then divide it."),
    ]
    return Q("divide_back", diff, text, ans, wrong, "Yes! The number is %d, and %d ÷ %d = %d." % (n, n, b, ans), hints, steps, beats)


# ── gap_subtract ────────────────────────────────────────────────────────────

def gap_subtract(a, b, c, diff):
    s = a + b
    ans = s - c
    assert ans > 0 and c + ans == s
    key = "gs%d_%d_%d" % (a, b, c)
    text = pick(key, ["What number must be subtracted from the sum of %d and %d to get %d?" % (a, b, c),
                      "The sum of %d and %d is found. Which number must be taken away from it to leave %d?" % (a, b, c)])
    wrong = [(s + c, "%d adds %d to the sum. We need the gap between the sum and %d." % (s + c, c, c)),
             (s, "%d is the sum of %d and %d. One more step: how much must go to leave %d?" % (s, a, b, c)),
             (a - c if a > c else b + c - a, "This leaves out one of the two numbers. First add %d and %d." % (a, b))]
    hints = [
        "First add the two numbers.",
        "The number to take away is the gap between the sum and %d." % c,
        "A similar one: from the sum of 300 and 150, take away 200 to leave 250, because 450 − 250 = 200.",
    ]
    steps = [("%d + %d = %d." % (a, b, s), "%d + %d = %d" % (a, b, s)), ("%d − %d = %d." % (s, c, ans), "%d - %d = %d" % (s, c, ans))]
    beats = [
        B("We add %d and %d. Then we take away a mystery number, and %d is left. What is the mystery number?" % (a, b, c),
          LB("q", "%d + %d − ? = %d" % (a, b, c), "given")),
        B("First find the sum. %d plus %d is %d." % (a, b, s), W("s", "%d + %d = %d" % (a, b, s))),
        ASK(key, "We have %d, and we want to be left with %d. How do we find what to take away?" % (s, c), "%d − %d" % (s, c),
            ["%d + %d" % (s, c), "%d − %d" % (c, b) if c > b else "%d − %d" % (a, c) if a > c else "%d + %d" % (a, c)],
            "The number to take away is the gap between %d and %d. To find a gap, take the smaller from the bigger." % (s, c)),
        B("So we work out %d minus %d, lining up the places." % (s, c), W("g", "%d − %d" % (s, c))),
        B("%d minus %d is %d. So we must subtract %d." % (s, c, ans, ans), ANSM("ans", "%d − %d = %d" % (s, c, ans)), CIRC("ans", str(ans))),
        B("Check by adding back. %d plus %d takes us to %d again. It fits." % (c, ans, s), W("c", "%d + %d = %d" % (c, ans, s))),
        B("So: do the sum first. Then the number to take away is the gap between what you have and what you want."),
    ]
    return Q("gap_subtract", diff, text, ans, wrong, "Yes! %d + %d = %d, and %d − %d = %d." % (a, b, s, s, ans, c), hints, steps, beats)


# ── compare_sign ────────────────────────────────────────────────────────────

def compare_sign(left, right, diff):
    lv, rv = E.whole_steps(left)[1], E.whole_steps(right)[1]
    sign = "<" if lv < rv else ">" if lv > rv else "="
    key = "cs" + left + right
    text = "Which sign goes in the box?  %s □ %s" % (left, right)
    names = {"<": "is less than", ">": "is greater than", "=": "equals"}
    wrong = []
    for s in ("<", ">", "="):
        if s != sign:
            wrong.append((s, "The left side is %d and the right side is %d, so the left side %s the right side." % (lv, rv, names[sign])))
    wrong.append(("None of these", "One of the three signs always fits: %d %s %d." % (lv, sign, rv)))
    hints = [
        "Work out each side on its own, using BODMAS.",
        "Then compare the two values.",
        "A similar one: 3 × 4 + 1 □ 2 × 7 gives 13 and 14, so the sign is <.",
    ]
    steps = [("Left side: %s = %d." % (left, lv), ""), ("Right side: %s = %d." % (right, rv), ""),
             ("%d %s %d, so the sign is %s." % (lv, sign, rv, sign), "")]
    sl, _ = E.whole_steps(left)
    sr, _ = E.whole_steps(right)
    beats = [
        B("Two sums, and a box between them. We work out each side, then compare.", LB("q", "%s □ %s" % (left, right), "given")),
        ASK(key, "On the left, which part do we work out first?", sl[0][0], [p for p in ("%s" % " ".join(left.split()[:3]), "%s" % " ".join(left.split()[-3:])) if p != sl[0][0]][:1] or ["the last part"],
            "Times goes before plus and minus."),
        B("Left side: %s. So the left side is %d." % (" ".join("%s is %d." % (say_expr(l), v) for l, v, _ in sl), lv),
          *[W("a%d" % i, "%s = %d" % (l, v)) for i, (l, v, _) in enumerate(sl[:5])]),
        B("Right side: %s. So the right side is %d." % (" ".join("%s is %d." % (say_expr(l), v) for l, v, _ in sr), rv),
          *[W("b%d" % i, "%s = %d" % (l, v)) for i, (l, v, _) in enumerate(sr[:5])]),
        B("Now compare: %d and %d. The left side %s the right side." % (lv, rv, names[sign]), ANS("ans", "%d %s %d" % (lv, sign, rv)), CIRC("ans", "%d %s %d" % (lv, sign, rv))),
        B("Work out both sides fully before you compare. A quick guess from the biggest number can fool you."),
    ]
    return Q("compare_sign", diff, text, sign, wrong[:3] if sign != "=" else wrong[:3], "Yes! %d %s %d." % (lv, sign, rv), hints, steps, beats)


def items():
    out = []
    for e, d in [("15 + 48 ÷ 6 × 3 − 9", "Medium"), ("72 ÷ 9 + 6 × 7 − 15", "Medium"), ("9 × 8 − 36 ÷ 4 + 11", "Medium"),
                 ("64 − 7 × 8 + 45 ÷ 5", "Hard"), ("120 ÷ 8 × 3 − 25 + 6", "Medium"), ("18 + 6 × 9 − 81 ÷ 9 × 4", "Hard"),
                 ("5 + 5 × 5 − 5 ÷ 5", "Easy"), ("14 × 3 − 56 ÷ 8 × 5 + 2", "Hard")]:
        out.append(bodmas_plain(e, d))
    for e, d in [("(36 + 4 × 6) ÷ 5 + 7 × 2", "Medium"), ("96 − [8 + 4 × (15 − 3 × 4)]", "Hard"), ("150 ÷ (12 + 3 × 6) + 9 × 4", "Medium"),
                 ("{84 − [20 + (36 ÷ 4 − 5) × 3]} ÷ 4", "Hard"), ("7 × (18 − 45 ÷ 5) − 20", "Medium"), ("200 − [64 ÷ (10 − 2) × 9]", "Hard"),
                 ("(25 + 35 ÷ 7) × 3 − 48 ÷ 6", "Hard"), ("[120 − (6 + 9) × 4] ÷ 12", "Medium")]:
        out.append(bodmas_brackets(e, d))
    for nums, ops, target, good, bad, d in [
            ([6, 8, 2, 5], ["×", "−", "+"], None, (1, 3), [(0, 1), (1, 2), (2, 3)], "Hard"),
            ([4, 9, 3, 2], ["×", "+", "−"], None, (1, 2), [(0, 1), (2, 3), (1, 3)], "Medium"),
            ([60, 10, 2, 3], ["÷", "+", "×"], None, (0, 2), [(0, 1), (1, 2), (2, 3)], "Hard"),
            ([7, 5, 3, 4], ["+", "×", "−"], None, (0, 1), [(1, 2), (2, 3), (1, 3)], "Medium"),
            ([48, 6, 2, 3], ["÷", "−", "+"], None, (1, 2), [(0, 1), (2, 3), (0, 2)], "Hard"),
            ([8, 7, 3, 2], ["×", "−", "+"], None, (1, 2), [(0, 1), (2, 3), (1, 3)], "Medium")]:
        out.append(bracket_where(nums, ops, target, good, bad, d))
    for nums, good, bad, target, d in [
            ([6, 4, 5, 8], ["+", "×", "−"], [["×", "+", "−"], ["−", "×", "+"], ["+", "+", "×"]], None, "Medium"),
            ([9, 3, 2, 4], ["×", "−", "+"], [["+", "×", "−"], ["×", "+", "−"], ["−", "×", "+"]], None, "Medium"),
            ([8, 6, 3, 5], ["+", "÷", "×"], [["×", "÷", "+"], ["+", "×", "−"], ["−", "÷", "+"]], None, "Hard"),
            ([12, 4, 3, 7], ["÷", "×", "+"], [["×", "÷", "+"], ["+", "×", "−"], ["−", "+", "×"]], None, "Hard"),
            ([7, 2, 9, 6], ["×", "+", "−"], [["+", "×", "−"], ["×", "−", "+"], ["+", "+", "×"]], 17, "Medium")]:
        out.append(signs_insert(nums, good, bad, target, d))
    for m, terms, d in [(8, [("+", 12, "L"), ("+", 15, "L"), ("−", 7, "R"), ("+", 5, "L")], "Hard"),
                        (9, [("+", 14, "L"), ("−", 4, "R"), ("+", 10, "L")], "Medium"),
                        (6, [("+", 23, "L"), ("+", 17, "L"), ("−", 6, "R"), ("+", 16, "L")], "Hard"),
                        (12, [("+", 9, "R"), ("+", 6, "L"), ("−", 5, "L")], "Medium"),
                        (25, [("+", 7, "L"), ("+", 9, "L"), ("−", 4, "R"), ("+", 8, "L")], "Hard"),
                        (11, [("+", 18, "L"), ("−", 3, "R"), ("+", 5, "L")], "Medium")]:
        out.append(common_number(m, terms, d))
    for kind, a, b, d in [("gross_boxes", 5, 1, "Medium"), ("gross_boxes", 4, 3, "Hard"), ("mix", 11, 6, "Easy"),
                          ("mix", 7, 9, "Medium"), ("give", 3, 14, "Hard"), ("give", 2, 9, "Medium")]:
        out.append(dozen_gross(kind, a, b, d))
    for group, ng, cost, n, item, d in [("gross", 1, 3024, 45, "notebooks", "Hard"), ("dozen", 1, 540, 17, "pens", "Medium"),
                                        ("gross", 1, 2160, 35, "pencil boxes", "Medium"), ("dozen", 3, 1296, 25, "bananas", "Hard"),
                                        ("gross", 2, 4320, 26, "erasers", "Hard"), ("dozen", 2, 912, 15, "candles", "Medium")]:
        out.append(gross_cost(group, ng, cost, n, item, d))
    for a, q, r, b, d in [(9, 16, 0, 4, "Easy"), (7, 18, 0, 6, "Medium"), (8, 21, 4, 4, "Hard"), (6, 25, 2, 8, "Hard"), (12, 15, 0, 9, "Medium")]:
        out.append(divide_back(a, q, r, b, d))
    for a, b, c, d in [(3045, 867, 2198, "Easy"), (4508, 1296, 3879, "Medium"), (2764, 938, 1852, "Medium"), (6030, 2485, 5617, "Hard"), (1999, 1001, 2345, "Easy"), (5280, 3745, 6908, "Medium")]:
        out.append(gap_subtract(a, b, c, d))
    for l, r, d in [("18 × 18 + 24", "17 × 19 + 30", "Hard"), ("1 + 3 + 5 + 7 + 9 + 11", "6 × 6", "Medium"),
                    ("25 × 4 − 36", "8 × 8", "Medium"), ("15 × 15 − 100", "11 × 11 + 5", "Hard")]:
        out.append(compare_sign(l, r, d))
    return out
