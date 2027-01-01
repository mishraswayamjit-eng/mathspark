"""Grade 4 Equations (gr4_equations): new questions, IPM style.

Every lesson writes the equation as a line of the board and solves it by doing the same thing to
both sides, so the equations board ('flow', borrowed from gr5_equations) can animate it. Answers
are whole numbers; no negative numbers appear anywhere; the words are Grade 4 words (no
"transpose", "variable" or "term").
"""
from fractions import Fraction as F

from lib import BOTH, DIVIDE, MARK, NOTE, Q, STRIKE, THINK, W, beat, choose, need, pick, slip, wslip

LETTERS = ["x", "y", "a", "p", "n", "b", "t", "k"]
NAMES = ["Riya", "Arjun", "Meera", "Kabir", "Isha", "Dev", "Anaya", "Rohan", "Sara", "Vihaan", "Tara", "Aarav"]


def lin(a, v):
    """'3x', 'x' for a = 1."""
    return v if a == 1 else "%d%s" % (a, v)


def side(a, v, b):
    """'3x + 4', '3x − 4', '3x'."""
    if b == 0:
        return lin(a, v)
    return "%s %s %d" % (lin(a, v), "+" if b > 0 else "−", abs(b))


def times_plus(a, t, b):
    """'4 × 8 + 14', '4 × 8 − 14', '8 + 22' (a = 1): a side worked out with t put in."""
    left = str(t) if a == 1 else "%d × %d" % (a, t)
    return left if b == 0 else "%s %s %d" % (left, "+" if b > 0 else "−", abs(b))


def check_sides(t, left_text, left_val, right_text, right_val, tail="The two sides do not match."):
    """A 'Check it' note for a number no slip gives: put it back into both sides."""
    if right_text is None:
        return (str(t), "Check it: %s = %d, not %d." % (left_text, left_val, right_val))
    return (str(t), "Check it: %s = %d, but %s = %d. %s" % (left_text, left_val, right_text, right_val, tail))


def said_lin(a, v):
    return v if a == 1 else "%d %s" % (a, v)


def said_side(a, v, b):
    if b == 0:
        return said_lin(a, v)
    return "%s, %s %d" % (said_lin(a, v), "plus" if b > 0 else "minus", abs(b))


def finish_beats(v, a, rhs, ans_v, check_line, check_say, remember):
    """The last beats of every solve: from 'a x = rhs' to 'x = value', the check and the method."""
    beats = []
    if a != 1:
        beats.append(beat("Not finished yet! %d is what %s is worth, not %s. What undoes times %d?" % (rhs, said_lin(a, v), v, a),
                          ask=choose("divide by %d" % a, ["take away %d" % a, "times %d" % a],
                                     "Times and divide undo each other. To undo times %d, we divide both sides by %d." % (a, a))))
        beats.append(beat("So we divide both sides by %d. %d divided by %d is %d." % (a, rhs, a, ans_v),
                          W("d1", "%d ÷ %d = %d" % (rhs, a, ans_v)), DIVIDE("s2", a)))
    beats.append(beat("So %s is %d. We found the hidden number." % (v, ans_v),
                      W("ans", "%s = %d" % (v, ans_v), tone="answer"), MARK("ans", "%s = %d" % (v, ans_v))))
    lines = check_line if isinstance(check_line, list) else [check_line]
    beats.append(beat(check_say, *[W("chk%d" % j, t) for j, t in enumerate(lines)]))
    beats.append(beat(remember))
    return beats


# ── E1: a x ± b = c ──────────────────────────────────────────────────────────

def e1(rng, level, i):
    v = LETTERS[i % len(LETTERS)]
    a = rng.randint(2, 9) if level != "Easy" else rng.randint(2, 5)
    x = rng.randint(3, 19) if level != "Easy" else rng.randint(2, 12)
    b = rng.randint(3, 40)
    minus = rng.random() < 0.5
    c = a * x - b if minus else a * x + b
    need(c > 0 and c != a * x)
    bb = -b if minus else b
    eq = "%s = %d" % (side(a, v, bb), c)
    # Second way: undo the steps backwards on the number itself.
    back = F(c + b, a) if minus else F(c - b, a)
    assert back == x and a * x + bb == c
    ax = c + b if minus else c - b
    slip_sign = (c - b) if minus else (c + b)
    wrong = []
    if slip_sign % a == 0 and slip_sign > 0:
        wrong.append(slip("(%d %s %d) ÷ %d" % (c, "−" if minus else "+", b, a), "This comes from %s the %d instead of %s: {sum}. To undo %s %d we must %s %d." % (
            "taking away" if minus else "adding", b, "adding it" if minus else "taking it away", "minus" if minus else "plus", b,
            "add" if minus else "take away", b)))
    wrong.append(slip("%d %s %d" % (c, "+" if minus else "−", b), "That is what %s is worth: {sum}. One more step: divide by %d to find %s itself." % (
        said_lin(a, v), a, v)))
    wrong.append(check_sides(x + 1, times_plus(a, x + 1, bb), a * (x + 1) + bb, None, c))
    wrong.append(check_sides(x + 2, times_plus(a, x + 2, bb), a * (x + 2) + bb, None, c))
    q = "Solve: %s. What is %s?" % (eq, v)
    if level == "Easy":
        q = "Find the value of %s: %s" % (v, eq)
    hints = [
        "Work backwards. Undo the %s first, then undo the times %d." % ("minus %d" % b if minus else "plus %d" % b, a),
        "%s %d on both sides, so that only %s is left on the left." % ("Add" if minus else "Take away", b, lin(a, v)),
        "A similar one: 4%s %s 6 = 26 gives 4%s = %d, so %s = %d." % (v, "−" if minus else "+", v, 32 if minus else 20, v, 8 if minus else 5),
    ]
    steps = [
        "%s %d on both sides: %s = %d %s %d = %d." % ("Add" if minus else "Take away", b, lin(a, v), c, "+" if minus else "−", b, ax),
        "Divide both sides by %d: %s = %d ÷ %d = %d." % (a, v, ax, a, x) if a > 1 else "So %s = %d." % (v, x),
        "Check: %d × %d %s %d = %d. So %s = %d." % (a, x, "−" if minus else "+", b, c, v, x),
    ]
    undo = "add" if minus else "take away"
    beats = [
        beat("Here is our equation. %s, equals %d. The %s is a hidden number, and we are going to find it." % (said_side(a, v, bb), c, v),
             W("g", eq, tone="given")),
        beat("%s means %d times %s. So a secret number was multiplied by %d, then %s %d, and that made %d." % (
            said_lin(a, v), a, v, a, "we took away" if minus else "we added", b, c), NOTE("g", lin(a, v), "%d times %s" % (a, v))),
        beat("Both sides are worth the same, like a level balance. What do we undo first?",
             ask=choose("the %s %d" % ("minus" if minus else "plus", b), ["the times %d" % a, "the %d" % c],
                        "We undo the last thing that was done first. That is the %s %d." % ("minus" if minus else "plus", b))),
        beat("To undo %s %d, we %s %d. We do it to both sides, so the balance stays level." % ("minus" if minus else "plus", b, undo, b),
             STRIKE("g", "%s %d" % ("−" if minus else "+", b), "%s %d" % ("+" if minus else "−", b)), BOTH("g", "%s %d" % ("+" if minus else "−", b))),
        beat("Now the left side is just %s. And %d %s %d makes %d." % (said_lin(a, v), c, "plus" if minus else "minus", b, ax),
             W("s1", "%s = %d %s %d" % (lin(a, v), c, "+" if minus else "−", b)), W("s2", "%s = %d" % (lin(a, v), ax))),
    ]
    beats += finish_beats(v, a, ax, x, "%d × %d %s %d = %d" % (a, x, "−" if minus else "+", b, c),
                          "Good mathematicians check. %d times %d is %d, and %s %d gives %d. It works!" % (
                              a, x, a * x, "take away" if minus else "add", b, c),
                          "So undo the plus or minus first, then the times. Do the same to both sides every time.")
    return Q("one-step-each-side", level, q, (str(x), "Yes! %s = %d, and %d × %d %s %d = %d." % (v, x, a, x, "−" if minus else "+", b, c)),
             wrong, hints, steps, beats, board="flow", check={"variable": v, "value": str(x)})


# ── E2: letters on both sides ────────────────────────────────────────────────

def e2(rng, level, i):
    v = LETTERS[(i + 3) % len(LETTERS)]
    x = rng.randint(3, 15)
    c = rng.randint(2, 7)
    a = c + rng.randint(2, 9)
    d = rng.randint(5, 60)
    # a x − b = c x + d   (b > 0), or a x + b = c x + d with d > b
    minus = rng.random() < 0.6
    if minus:
        b = a * x - c * x - d
        need(b > 0)
        left = side(a, v, -b)
    else:
        b = c * x + d - a * x
        need(b > 0)
        left = side(a, v, b)
    bb = -b if minus else b
    assert a * x + bb == c * x + d
    need(lin(c, v) not in left)
    eq = "%s = %s" % (left, side(c, v, d))
    k = a - c
    rhs = d + b if minus else d - b
    need(rhs > 0)
    # Second way: try every whole number until both sides match.
    found = [t for t in range(0, 200) if a * t + bb == c * t + d]
    assert found == [x]
    def both(t):
        return check_sides(t, times_plus(a, t, bb), a * t + bb, times_plus(c, t, d), c * t + d)
    wrong = []
    if (d - b if minus else d + b) > 0 and (d - b if minus else d + b) % k == 0:
        wrong.append(slip("(%d %s %d) ÷ %d" % (d, "−" if minus else "+", b, k), "This moves the %d across without undoing it: {sum}. To undo %s %d, %s %d on both sides." % (
            b, "minus" if minus else "plus", b, "add" if minus else "take away", b)))
    if (a + c) and rhs % (a + c) == 0 and rhs // (a + c) != x:
        wrong.append(slip("%d ÷ %d" % (rhs, a + c), "This adds %s and %s to get %s: {sum}. But %s was taken from both sides, so it is %d%s, not %d%s." % (
            lin(a, v), lin(c, v), lin(a + c, v), lin(c, v), k, v, a + c, v)))
    wrong.append(slip("%d %s %d" % (d, "+" if minus else "−", b), "That is what %s is worth: {sum}. Divide by %d to find %s." % (lin(k, v), k, v))
                 if k > 1 else both(rhs + 1))
    wrong.append(both(x + 1))
    wrong.append(both(x + 3))
    text = pick("e2%d" % i, ["Solve for %s: %s", "Find the value of %s in the equation %s", "If %s is a whole number and %s, what is %s?"])
    if text.count("%s") == 3:
        q = text % (v, eq, v)
    else:
        q = text % (v, eq)
    hints = [
        "There is %s on both sides. First take %s away from both sides, so the letter is on one side only." % (v, lin(c, v)),
        "%s take away %s leaves %s. Then clear the %d." % (lin(a, v), lin(c, v), lin(k, v), b),
        "A similar one: 5%s + 2 = 3%s + 12. Take 3%s from both sides: 2%s + 2 = 12, so 2%s = 10 and %s = 5." % (v, v, v, v, v, v),
    ]
    steps = [
        "Take %s from both sides: %s = %d." % (lin(c, v), side(k, v, bb), d),
        "%s %d on both sides: %s = %d." % ("Add" if minus else "Take away", b, lin(k, v), rhs),
        ("Divide by %d: %s = %d. Check: %d × %d %s %d = %d and %d × %d + %d = %d." % (k, v, x, a, x, "−" if minus else "+", b, a * x + bb, c, x, d, c * x + d))
        if k > 1 else ("So %s = %d. Check: both sides come to %d." % (v, x, c * x + d)),
    ]
    beats = [
        beat("Here is our equation. %s, equals %s. This time the hidden number %s is on both sides." % (said_side(a, v, bb), said_side(c, v, d), v),
             W("g", eq, tone="given")),
        beat("Let's gather the %s's on one side first. Which is the smaller amount of %s?" % (v, v),
             ask=choose(said_lin(c, v), [said_lin(a, v), "%d" % d],
                        "Look at the two sides. %s is less than %s, so we take %s away from both sides." % (said_lin(c, v), said_lin(a, v), said_lin(c, v)))),
        beat("So we take %s away from both sides. The balance stays level." % said_lin(c, v),
             STRIKE("g", lin(c, v), "− %s" % lin(c, v)), BOTH("g", "− %s" % lin(c, v))),
        beat("%s take away %s leaves %s. Now %s is on the left side only." % (said_lin(a, v), said_lin(c, v), said_lin(k, v), v),
             W("s0", "%s = %d" % (side(k, v, bb), d))),
        beat("Next we clear the %d. To undo %s %d, we %s %d on both sides. %d %s %d makes %d." % (
            b, "minus" if minus else "plus", b, "add" if minus else "take away", b, d, "plus" if minus else "minus", b, rhs),
             BOTH("s0", "%s %d" % ("+" if minus else "−", b)), W("s2", "%s = %d" % (lin(k, v), rhs))),
    ]
    beats += finish_beats(v, k, rhs, x, ["%d × %d %s %d = %d" % (a, x, "−" if minus else "+", b, a * x + bb),
                                         "%d × %d + %d = %d" % (c, x, d, c * x + d)],
                          "Let's check both sides with %d. The left makes %d, and the right makes %d too. They match!" % (
                              x, a * x + bb, c * x + d),
                          "When the letter is on both sides, take the smaller amount away from both sides first. Then solve as usual.")
    return Q("letters-both-sides", level, q, (str(x), "Yes! With %s = %d both sides come to %d." % (v, x, c * x + d)),
             wrong, hints, steps, beats, board="flow", check={"variable": v, "value": str(x)})


# ── E3: a bracket ────────────────────────────────────────────────────────────

def e3(rng, level, i):
    v = LETTERS[(i + 5) % len(LETTERS)]
    x = rng.randint(2, 12)
    p = rng.randint(2, 6)
    q_ = rng.randint(1, 9)
    minus = rng.random() < 0.4
    inner = x - q_ if minus else x + q_
    need(inner > 0)
    c = rng.randint(1, p - 1) if p > 2 else 1
    need(c < p)
    # p(x ± q) = c x + d
    d = p * inner - c * x
    need(d > 0)
    need(str(q_) not in str(p))
    br = "%d(%s %s %d)" % (p, v, "−" if minus else "+", q_)
    eq = "%s = %s" % (br, side(c, v, d))
    found = [t for t in range(0, 200) if p * (t - q_ if minus else t + q_) == c * t + d]
    assert found == [x]
    pq = p * q_
    opened = side(p, v, -pq if minus else pq)
    k = p - c
    rhs = d + pq if minus else d - pq
    need(rhs > 0)
    assert k * x == rhs
    def both(t):
        return check_sides(t, "%d × (%d %s %d)" % (p, t, "−" if minus else "+", q_), p * (t - q_ if minus else t + q_),
                           times_plus(c, t, d), c * t + d)
    wrong = []
    # slip: multiply only the letter (p x + q)
    s1 = d + q_ if minus else d - q_
    if s1 > 0 and s1 % k == 0 and s1 // k != x:
        made = ("(%d %s %d) ÷ %d" % (d, "+" if minus else "−", q_, k)) if k > 1 else ("%d %s %d" % (d, "+" if minus else "−", q_))
        wrong.append(slip(made, "This multiplies only the %s by %d: {sum}. The %d inside the bracket must be multiplied by %d too." % (v, p, q_, p)))
    wrong.append(slip("%d %s %d" % (d, "+" if minus else "−", pq), "That is what %s is worth: {sum}. Divide by %d to finish." % (lin(k, v), k))
                 if k > 1 else both(x + 2))
    wrong.append(both(x + 1))
    wrong.append(both(x + 4))
    q = "Solve the equation %s. What is the value of %s?" % (eq, v)
    hints = [
        "Open the bracket first: %d times everything inside it." % p,
        "%d times %s is %s, and %d times %d is %d. Then take %s away from both sides." % (p, v, lin(p, v), p, q_, pq, lin(c, v)),
        "A similar one: 3(%s + 2) = %s + 14 opens to 3%s + 6 = %s + 14, so 2%s = 8 and %s = 4." % (v, v, v, v, v, v),
    ]
    steps = [
        "Open the bracket: %s = %s." % (opened, side(c, v, d)),
        "Take %s from both sides and %s %d: %s = %d." % (lin(c, v), "add" if minus else "take away", pq, lin(k, v), rhs),
        "So %s = %d. Check: %d × %d = %d and %d × %d + %d = %d." % (v, x, p, inner, p * inner, c, x, d, c * x + d),
    ]
    beats = [
        beat("Here is our equation: %d times, open bracket, %s %s %d, close bracket, equals %s." % (p, v, "minus" if minus else "plus", q_, said_side(c, v, d)),
             W("g", eq, tone="given")),
        beat("The %d outside the bracket multiplies everything inside it. What is %d times %d?" % (p, p, q_),
             ask=choose(str(pq), [str(q_), str(p + q_)],
                        "Careful: the %d multiplies the %d as well, not only the %s. %d times %d is %d." % (p, q_, v, p, q_, pq))),
        beat("So the bracket opens to %s. This is the trap: the %d inside gets multiplied too." % (said_side(p, v, -pq if minus else pq), q_),
             {"op": "arc", "line": "g", "from": {"text": str(p)}, "to": [{"text": v}, {"text": str(q_)}]},
             W("s0", "%s = %s" % (opened, side(c, v, d)))),
        beat("Now take %s away from both sides, and %s %d on both sides." % (said_lin(c, v), "add" if minus else "take away", pq),
             BOTH("s0", "− %s" % lin(c, v))),
        beat("%s take away %s leaves %s. And %d %s %d makes %d." % (said_lin(p, v), said_lin(c, v), said_lin(k, v), d, "plus" if minus else "minus", pq, rhs),
             W("s2", "%s = %d" % (lin(k, v), rhs))),
    ]
    beats += finish_beats(v, k, rhs, x, ["%d × %d = %d" % (p, inner, p * inner), "%d × %d + %d = %d" % (c, x, d, c * x + d)],
                          "Check with %d. Inside the bracket we get %d, and %d times %d is %d. The right side is %d too. It works!" % (
                              x, inner, p, inner, p * inner, c * x + d),
                          "Open the bracket first, multiplying everything inside. Then gather the letters and solve.")
    return Q("bracket", level, q, (str(x), "Yes! %d × %d = %d, and %d × %d + %d = %d." % (p, inner, p * inner, c, x, d, c * x + d)),
             wrong, hints, steps, beats, board="flow", check={"variable": v, "value": str(x)})


# ── E4: solve, then work out another expression ──────────────────────────────

def e4(rng, level, i):
    v = LETTERS[(i + 1) % len(LETTERS)]
    x = rng.randint(3, 14)
    a = rng.randint(3, 12)
    b = rng.randint(3, 30)
    minus = rng.random() < 0.5
    c = a * x - b if minus else a * x + b
    need(c > 0)
    e = rng.randint(2, 9)
    f = rng.randint(3, 40)
    need(e != a)
    target = e * x + f
    bb = -b if minus else b
    eq = "%s = %d" % (side(a, v, bb), c)
    tgt = side(e, v, f)
    assert F(c - bb, a) == x
    ax = c - bb
    wrong = []
    wrong.append(slip("(%d %s %d) ÷ %d" % (c, "+" if minus else "−", b, a), "That is the value of %s itself: {sum}. The question wants %s." % (v, tgt)))
    if e * x - f > 0:
        wrong.append(slip("%d × %d − %d" % (e, x, f), "This takes %d away: {sum}. The question says plus %d." % (f, f)))
    wrong.append(slip("%d × %d + %d" % (e, x + 1, f), "This uses %s = %d: {sum}. Check the value of %s first." % (v, x + 1, v)))
    wrong.append((str(target + 10), "Check it: %d × %d + %d = %d, so %d is 10 too many: %d − 10 = %d." % (e, x, f, target, target + 10, target + 10, target)))
    q = pick("e4%d" % i, ["If %s = %d, what is the value of %s?", "Given that %s = %d, find the value of %s."]) % (side(a, v, bb), c, tgt)
    hints = [
        "First find %s from the equation. Then put it into %s." % (v, tgt),
        "%s %d on both sides to get %s alone, then divide by %d." % ("Add" if minus else "Take away", b, lin(a, v), a),
        "A similar one: if 2%s + 3 = 11, then %s = 4, so 5%s + 1 = 21." % (v, v, v),
    ]
    steps = [
        "%s = %d %s %d = %d, so %s = %d ÷ %d = %d." % (lin(a, v), c, "+" if minus else "−", b, ax, v, ax, a, x),
        "%s = %d × %d + %d = %d + %d." % (tgt, e, x, f, e * x, f),
        "So %s = %d." % (tgt, target),
    ]
    beats = [
        beat("We know that %s, equals %d. We want the value of %s." % (said_side(a, v, bb), c, said_side(e, v, f)),
             W("g", eq, tone="given"), W("t", "%s = ?" % tgt)),
        beat("To get there, we first find the hidden number %s. What do we undo first?" % v,
             ask=choose("the %s %d" % ("minus" if minus else "plus", b), ["the times %d" % a, "the %d" % f],
                        "Undo the last thing first: the %s %d." % ("minus" if minus else "plus", b))),
        beat("To undo %s %d, we %s %d on both sides." % ("minus" if minus else "plus", b, "add" if minus else "take away", b),
             STRIKE("g", "%s %d" % ("−" if minus else "+", b), "%s %d" % ("+" if minus else "−", b)), BOTH("g", "%s %d" % ("+" if minus else "−", b))),
        beat("%d %s %d makes %d. So %s is %d." % (c, "plus" if minus else "minus", b, ax, said_lin(a, v), ax),
             W("s1", "%s = %d %s %d" % (lin(a, v), c, "+" if minus else "−", b)), W("s2", "%s = %d" % (lin(a, v), ax))),
        beat("Now divide both sides by %d. %d divided by %d is %d, so %s is %d." % (a, ax, a, x, v, x),
             DIVIDE("s2", a), W("x", "%s = %d" % (v, x))),
        beat("Don't stop at %d! The question asks for %s. What do we do with the %d now?" % (x, said_side(e, v, f), x),
             ask=choose("put it in place of %s" % v, ["choose %d" % x, "add %d to it" % a],
                        "%d is only %s. We put it into %s to finish." % (x, v, said_side(e, v, f)))),
        beat("%d times %d is %d, and %d more makes %d." % (e, x, e * x, f, target),
             W("s3", "%d × %d = %d" % (e, x, e * x)), W("s4", "%d + %d = %d" % (e * x, f, target))),
        beat("So %s is %d." % (said_side(e, v, f), target),
             W("ans", "%s = %d" % (tgt, target), tone="answer"), MARK("ans", str(target))),
        beat("Find the hidden number first. Then put it into the new expression. The answer is %d." % target),
    ]
    return Q("solve-then-evaluate", level, q, (str(target), "Yes! %s = %d, so %s = %d × %d + %d = %d." % (v, x, tgt, e, x, f, target)),
             wrong, hints, steps, beats, board="flow", check={"variable": v, "value": str(x)})


# ── E5: think of a number ────────────────────────────────────────────────────

def e5(rng, level, i):
    name = NAMES[i % len(NAMES)]
    x = rng.randint(4, 25)
    a = rng.randint(2, 6)
    b = rng.randint(3, 30)
    minus = rng.random() < 0.4
    c = a * x - b if minus else a * x + b
    need(c > 0)
    times = {2: "doubles it", 3: "multiplies it by 3", 4: "multiplies it by 4", 5: "multiplies it by 5", 6: "multiplies it by 6"}[a]
    q = "%s thinks of a number. %s %s and then %s %d. The answer is %d. What number did %s think of?" % (
        name, "She" if i % 2 == 0 else "He", times, "takes away" if minus else "adds", b, c, name)
    bb = -b if minus else b
    eq = "%s = %d" % (side(a, "n", bb), c)
    back = (c + b) // a if minus else (c - b) // a
    assert back == x and a * x + bb == c
    ax = c - bb
    wrong = []
    s1 = (c - b) if minus else (c + b)
    if s1 > 0 and s1 % a == 0:
        wrong.append(slip("(%d %s %d) ÷ %d" % (c, "−" if minus else "+", b, a), "This %s the %d instead of %s: {sum}. Working backwards, every step is undone." % (
            "takes away" if minus else "adds", b, "adding it" if minus else "taking it away")))
    wrong.append(slip("%d %s %d" % (c, "+" if minus else "−", b), "That is the number after it was multiplied by %d: {sum}. One more step back: divide by %d." % (a, a)))
    if c % a == 0:
        wrong.append(wslip("%d ÷ %d %s %d" % (c, a, "+" if minus else "−", b), "This divides first and then undoes the %d: {sum}. Undo the last step first." % b))
    wrong.append(check_sides(x + 2, times_plus(1, x + 2, 0) + " × %d %s %d" % (a, "−" if minus else "+", b), (x + 2) * a + bb, None, c))
    wrong.append(check_sides(x - 1, times_plus(1, x - 1, 0) + " × %d %s %d" % (a, "−" if minus else "+", b), (x - 1) * a + bb, None, c))
    hints = [
        "Call the number n. Write what %s did as an equation." % name,
        "n %s gives %s, then %s %d: %s = %d." % (times.replace("it", ""), lin(a, "n"), "minus" if minus else "plus", b, side(a, "n", bb), c),
        "A similar one: think of a number, multiply by 3 and add 4 to get 19. Then 3n = 15, so n = 5.",
    ]
    steps = [
        "Call the number n. Then %s = %d." % (side(a, "n", bb), c),
        "%s %d on both sides: %s = %d." % ("Add" if minus else "Take away", b, lin(a, "n"), ax),
        "Divide by %d: n = %d. Check: %d × %d %s %d = %d." % (a, x, x, a, "−" if minus else "+", b, c),
    ]
    beats = [
        beat("%s thinks of a number, %s, %s %d, and gets %d. Let's call the secret number n." % (
            name, times.replace("it", "the number"), "takes away" if minus else "adds", b, c),
             W("g0", "secret number: n", tone="given", label=True)),
        beat("Let's write the story as an equation. %s, %s %d, equals %d." % (said_lin(a, "n"), "minus" if minus else "plus", b, c),
             W("g", eq)),
        beat("To find n, we undo the steps, the last one first. Which step was last?",
             ask=choose("%s %d" % ("taking away" if minus else "adding", b), ["multiplying by %d" % a, "getting %d" % c],
                        "The story ends with %s %d. So that is what we undo first." % ("taking away" if minus else "adding", b))),
        beat("To undo it, we %s %d on both sides." % ("add" if minus else "take away", b),
             STRIKE("g", "%s %d" % ("−" if minus else "+", b), "%s %d" % ("+" if minus else "−", b)), BOTH("g", "%s %d" % ("+" if minus else "−", b))),
        beat("%d %s %d makes %d. So %s is %d." % (c, "plus" if minus else "minus", b, ax, said_lin(a, "n"), ax),
             W("s1", "%s = %d %s %d" % (lin(a, "n"), c, "+" if minus else "−", b)), W("s2", "%s = %d" % (lin(a, "n"), ax))),
    ]
    beats += finish_beats("n", a, ax, x, "%d × %d %s %d = %d" % (x, a, "−" if minus else "+", b, c),
                          "Check by telling the story forwards. %d times %d is %d, and %s %d gives %d. It works!" % (
                              x, a, a * x, "taking away" if minus else "adding", b, c),
                          "Write the story as an equation. Then undo the steps backwards, the last one first.")
    return Q("think-of-a-number", level, q, (str(x), "Yes! %d × %d %s %d = %d." % (x, a, "−" if minus else "+", b, c)),
             wrong, hints, steps, beats, board="flow", check={"variable": "n", "value": str(x)})


# ── E6: consecutive numbers ──────────────────────────────────────────────────

def e6(rng, level, i):
    kind = pick("e6k%d" % i, ["numbers", "even", "odd"])
    count = 3 if level != "Hard" or i % 2 == 0 else 4
    step = 1 if kind == "numbers" else 2
    first = rng.randint(8, 60)
    if kind == "even":
        first += first % 2
    if kind == "odd":
        first += 1 - first % 2
    nums = [first + step * j for j in range(count)]
    total = sum(nums)
    ask_big = i % 2 == 0
    want = nums[-1] if ask_big else nums[0]
    word = {"numbers": "whole numbers that come one after another", "even": "even numbers that come one after another",
            "odd": "odd numbers that come one after another"}[kind]
    q = "The sum of %d %s is %d. What is the %s of them?" % (count, word, total, "greatest" if ask_big else "smallest")
    parts = ["n"] + ["n + %d" % (step * j) for j in range(1, count)]
    add = sum(step * j for j in range(1, count))
    eq = "%s = %d" % (" + ".join(parts), total)
    need((total - add) % count == 0)
    x = (total - add) // count
    assert x == first
    # Second way: the middle number is the average (or the two middles' average).
    assert F(total, count) == F(nums[0] + nums[-1], 2)
    big_small = "greatest" if ask_big else "smallest"

    def run_from(t):
        """A 'Check it' note: the numbers in a row that t would belong to (t the greatest or the smallest) do not add to the sum."""
        run = [t - step * (count - 1 - j) for j in range(count)] if ask_big else [t + step * j for j in range(count)]
        if min(run) <= 0:
            return None
        return (str(t), "Check it: %s = %d, not %d." % (" + ".join(str(r) for r in run), sum(run), total))
    wrong = []
    if ask_big:
        wrong.append(slip("(%d − %d) ÷ %d" % (total, add, count), "This is the smallest of the %d numbers: {sum}. The question asks for the greatest." % count))
    else:
        wrong.append(slip("%d + %d" % (first, step * (count - 1)), "This is the greatest of the %d numbers: {sum}. The question asks for the smallest." % count))
    if count == 3:
        wrong.append(slip("%d ÷ 3" % total, "This is the middle number: {sum}. The question asks for the %s." % big_small))
    else:
        wrong.append(slip("%d + %d" % (first, step), "This is the second number: {sum}. It is not the %s." % big_small))
    # Three in a row always share the sum equally (the middle number, above), so the old "share it
    # equally" slip was only ever a whole number for four in a row, where it is not one: no slip here.
    wrong.append(run_from(want + step * count) if count == 3 else None)
    wrong.append(run_from(want + step))
    wrong.append(run_from(want - step))
    wrong.append(slip("%d + %d" % (first, 2 * step), "This is the third number: {sum}. It is not the %s." % big_small))
    hints = [
        "Call the smallest number n. The next ones are %s." % ", ".join(parts[1:]),
        "Add them: %dn + %d = %d. Then find n." % (count, add, total),
        "A similar one: three numbers in a row add to 30. n + n + 1 + n + 2 = 30 gives 3n = 27, so n = 9 and the numbers are 9, 10, 11.",
    ]
    steps = [
        "Call the smallest number n: %s = %d, so %dn + %d = %d." % (" + ".join(parts), total, count, add, total),
        "%dn = %d, so n = %d." % (count, total - add, x),
        "The numbers are %s, and the %s is %d." % (", ".join(str(t) for t in nums), "greatest" if ask_big else "smallest", want),
    ]
    beats = [
        beat("%d %s add up to %d. We want the %s." % (count, word, total, "greatest" if ask_big else "smallest"),
             W("g0", "%d numbers in a row, sum %d" % (count, total), tone="given", label=True)),
        beat("Call the smallest one n. Each next number is %d more than the one before it." % step,
             W("g1", ", ".join(parts), label=True)),
        beat("Add all %d and the sum is %d. How many n's are there?" % (count, total),
             W("g", eq), ask=choose(str(count), [str(count - 1), str(count + 1)], "Count them: there is one n in each of the %d numbers." % count)),
        beat("So we have %d n, plus %d, equals %d." % (count, add, total), W("s0", "%dn + %d = %d" % (count, add, total))),
        beat("Take %d away from both sides. %d minus %d is %d." % (add, total, add, total - add),
             BOTH("s0", "− %d" % add), W("s2", "%dn = %d" % (count, total - add))),
        beat("Divide both sides by %d. %d divided by %d is %d. So n is %d." % (count, total - add, count, x, x),
             DIVIDE("s2", count), W("x", "n = %d" % x)),
        beat("Careful! n is the smallest number. Which number does the question want?",
             ask=choose("the %s" % ("greatest" if ask_big else "smallest"), ["the middle one", "n plus 1"],
                        "Read the question again: it asks for the %s." % ("greatest" if ask_big else "smallest"))),
        beat("The numbers are %s. They add up to %d." % (", ".join(str(t) for t in nums), total),
             W("list", " + ".join(str(t) for t in nums) + " = %d" % total)),
        beat("So the %s number is %d." % ("greatest" if ask_big else "smallest", want),
             W("ans", "%s = %d" % ("greatest" if ask_big else "smallest", want), tone="answer", label=True), MARK("ans", str(want))),
        beat("Call the smallest number n, write the sum as an equation, and solve. Then read what the question asks for."),
    ]
    right = (str(want), "Yes! The numbers are %s, which add up to %d." % (", ".join(str(t) for t in nums), total))
    return Q("consecutive-numbers", level, q, right, wrong, hints, steps, beats, board="flow", check={"variable": "n", "value": str(x)})


# ── E7: more than, and a total ───────────────────────────────────────────────

STORIES = [
    ("At a meeting there were {d} more women than men. There were {t} people in all. How many women were there?", "men", "women", True),
    ("A box has {d} more red beads than blue beads. It has {t} beads in all, all red or blue. How many blue beads are there?", "blue beads", "red beads", False),
    ("In a class there are {d} fewer boys than girls. There are {t} children in all. How many girls are there?", "boys", "girls", True),
    ("A farmer has {d} more hens than ducks. Together he has {t} birds. How many hens does he have?", "ducks", "hens", True),
    ("Two baskets hold {t} mangoes altogether. The big basket has {d} more mangoes than the small one. How many mangoes are in the small basket?", "small basket", "big basket", False),
    ("A school bought {t} notebooks, some ruled and some plain. There were {d} more ruled than plain. How many ruled notebooks were there?", "plain", "ruled", True),
]


def e7(rng, level, i):
    story, small, big, ask_big = STORIES[i % len(STORIES)]
    n = rng.randint(15, 90)
    d = rng.randint(6, 40)
    t = 2 * n + d
    q = story.format(d=d, t=t)
    want = n + d if ask_big else n
    eq = "n + n + %d = %d" % (d, t)
    assert (t - d) % 2 == 0 and (t - d) // 2 == n
    # Second way: take the extra away, then halve.
    assert (t - d) / 2 == n and n + (n + d) == t
    wrong = []
    if ask_big:
        wrong.append(slip("(%d − %d) ÷ 2" % (t, d), "This is the number of %s: {sum}. The question asks for the %s." % (small, big)))
    else:
        wrong.append(slip("%d + %d" % (n, d), "This is the number of %s: {sum}. The question asks for the %s." % (big, small)))
    wrong.append(wslip("%d ÷ 2" % t, "This shares %d equally: {sum}. But one group has %d more, so the two are not equal." % (t, d)))
    wrong.append(slip("%d − %d" % (t, d), "That is two lots of the smaller number: {sum}. Halve it to get one lot."))
    wrong.append(slip("%d + %d" % (want, d), "This adds the %d once too often: {sum}." % d))
    pair = (want + 2 - d, want + 2) if ask_big else (want + 2, want + 2 + d)
    wrong.append((str(want + 2), "Check it: %d + %d = %d, not %d." % (pair[0], pair[1], pair[0] + pair[1], t)))
    hints = [
        "Call the smaller number n. The bigger one is n + %d." % d,
        "Together they make %d: n + n + %d = %d." % (t, d, t),
        "A similar one: 30 sweets in two bags, one has 4 more. n + n + 4 = 30 gives 2n = 26, so n = 13 and the other bag has 17.",
    ]
    steps = [
        "Call the smaller number n. Then n + n + %d = %d, so 2n + %d = %d." % (d, t, d, t),
        "2n = %d − %d = %d, so n = %d." % (t, d, t - d, n),
        "The %s number is %d and the %s is %d. The answer is %d." % ("smaller", n, "bigger", n + d, want),
    ]
    beats = [
        beat("%d in all, and one group has %d more than the other. Let's find the %s." % (t, d, big if ask_big else small),
             W("g0", "%s = %s + %d,  total %d" % (big, small, d, t), tone="given", label=True)),
        beat("Call the smaller group n. Then the bigger group is n, plus %d. Together they make %d." % (d, t),
             W("g", eq)),
        beat("n plus n is 2 n. So 2 n, plus %d, equals %d. What do we do first?" % (d, t),
             W("s0", "2n + %d = %d" % (d, t)),
             ask=choose("take away %d" % d, ["divide by 2", "add %d" % d], "We undo the plus %d first, by taking %d away from both sides." % (d, d))),
        beat("%d minus %d is %d. So 2 n is %d." % (t, d, t - d, t - d), BOTH("s0", "− %d" % d), W("s2", "2n = %d" % (t - d))),
        beat("Divide both sides by 2. %d divided by 2 is %d. So n is %d." % (t - d, n, n), DIVIDE("s2", 2), W("x", "n = %d" % n)),
        beat("n is the smaller group, %s. The %s has %d more: %d plus %d is %d." % (small, big, d, n, d, n + d),
             W("s4", "%d + %d = %d" % (n, d, n + d))),
        beat("Check: %d plus %d makes %d. That is the total." % (n, n + d, t), W("chk", "%d + %d = %d" % (n, n + d, t))),
        beat("So the answer is %d." % want,
             W("ans", "%s = %d" % (big if ask_big else small, want), tone="answer", label=True), MARK("ans", str(want))),
        beat("Call the smaller amount n, write the total as an equation, then solve. Read which group the question wants."),
    ]
    return Q("more-than-and-total", level, q, (str(want), "Yes! %d and %d differ by %d and add up to %d." % (n, n + d, d, t)),
             wrong, hints, steps, beats, board="flow", check={"variable": "n", "value": str(n)})


PLAN = [
    (e1, ["Easy", "Easy", "Medium", "Medium", "Medium", "Easy"]),
    (e2, ["Medium", "Medium", "Hard", "Medium", "Hard", "Hard", "Medium"]),
    (e3, ["Hard", "Hard", "Medium", "Hard", "Hard", "Medium"]),
    (e4, ["Medium", "Hard", "Medium", "Hard", "Medium", "Hard"]),
    (e5, ["Medium", "Medium", "Easy", "Medium", "Medium"]),
    (e6, ["Hard", "Medium", "Hard", "Hard", "Medium"]),
    (e7, ["Medium", "Hard", "Medium", "Hard", "Medium"]),
]
