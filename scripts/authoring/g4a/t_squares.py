"""Grade 4 Squares & Square Roots: new exam-style questions (writer A, Release 4.1).

Question types (modelled on the kinds the real papers ask, not their text or numbers):
  square_of        the square of a two-digit number
  root_of          the square root of a four-digit perfect square (bounds and the last digit)
  least_add        the least number to add to reach a perfect square
  least_subtract   the least number to take away to reach a perfect square
  which_square     which of four numbers is a perfect square (ending rules)
  rows_story       people or chairs in a square: one row, left over, or more needed
  next_square      from a square to the square of the next (or the one before) number
  smallest_multiplier  the smallest number to multiply by to get a perfect square
  odd_sum          the sum of the odd numbers from 1 as a square
"""
from fractions import Fraction as F

from lib import ASK, B, CIRC, FIG, GIVEN, LB, Q, STRIKE, W, isqrt_exact, pf, pick, similar, slip, token_targets

TOPIC = "gr4_squares"


def sq_lines(n, ids):
    """Lines that work out n × n by splitting one n into tens and ones. Returns (ops, say)."""
    t, u = n // 10 * 10, n % 10
    if u == 0 or n < 20:
        return [W(ids[2], "%d × %d = %d" % (n, n, n * n))], "%d times %d is %d." % (n, n, n * n)
    ops = [W(ids[0], "%d × %d = %d" % (n, t, n * t)), W(ids[1], "%d × %d = %d" % (n, u, n * u)), W(ids[2], "%d × %d = %d" % (n, n, n * n))]
    return ops, "%d times %d is %d, and %d times %d is %d. Together, %d." % (n, t, n * t, n, u, n * u, n * n)


def S(made, note):
    """A wrong choice from a named slip: (its whole-number value, the note with the slip's sum)."""
    text, n = slip(made, note)
    v = F(text)
    assert v.denominator == 1, (made, text)
    return int(v), n


NONE = (None, None)


def distinct(ans, cands, k=3):
    out = []
    for v, note in cands:
        if v is None or note is None or v <= 0:
            continue
        if v != ans and v not in [x for x, _ in out]:
            out.append((v, note))
    assert len(out) >= k, (ans, cands)
    return out[:k]


# ── square_of ───────────────────────────────────────────────────────────────

def square_of(n, diff):
    ans = n * n
    t, u = n // 10 * 10, n % 10
    assert ans == t * t + 2 * t * u + u * u
    key = "so%d" % n
    text = pick(key, ["What is the square of %d?" % n, "Find the square of %d." % n])
    wrong = distinct(ans, [S("%d × %d + %d × %d" % (t, t, u, u), "That squares only the tens and the ones: {sum}. It leaves out part of the square: multiply all of %d by %d." % (n, n)),
                           S("%d × 2" % n, "That doubles %d: {sum}. Squaring means %d × %d." % (n, n, n)),
                           S("%d × %d" % (n, n + 1), "That is one %d too many: {sum}. Squaring means %d × %d." % (n, n, n)),
                           (ans - 10, "Check it: %d + 10 = %d, which is %d × %d." % (ans - 10, ans, n, n))])
    hints = ["The square of a number is the number times itself.",
             "Split one %d into %d and %d, multiply each part, then add." % (n, t, u),
             similar([ans], "A similar one: 23 × 23 = 23 × 20 + 23 × 3 = 460 + 69 = 529.", "A similar one: 31 × 31 = 31 × 30 + 31 × 1 = 930 + 31 = 961.")]
    steps = [("%d × %d = %d × %d + %d × %d." % (n, n, n, t, n, u), ""), ("%d + %d = %d." % (n * t, n * u, ans), ""), ("So the square of %d is %d." % (n, ans), "")]
    beats = [
        B("The square of %d means %d multiplied by itself." % (n, n), GIVEN("l1", "The square of %d = ?" % n)),
        ASK(key, "Which sum gives the square of %d?" % n, "%d × %d" % (n, n), ["%d × 2" % n, "%d + %d" % (n, n)],
            "Squaring means the number times itself. So it is %d times %d, not %d times 2." % (n, n, n)),
        B("%d times %d is easier in two parts. Split one %d into %d and %d." % (n, n, n, t, u), W("l2", "%d × %d = %d × %d + %d × %d" % (n, n, n, t, n, u))),
        B("%d times %d is %d. And %d times %d is %d." % (n, t, n * t, n, u, n * u), W("l3", "%d × %d = %d" % (n, t, n * t)), W("l4", "%d × %d = %d" % (n, u, n * u))),
        B("%d plus %d is %d. So the square of %d is %d." % (n * t, n * u, ans, n, ans), W("l5", "%d + %d = %d" % (n * t, n * u, ans)), W("l6", str(ans), "answer"), CIRC("l6", str(ans))),
        B("Careful: %d times %d plus %d times %d is only %d. That leaves out part of the square." % (t, t, u, u, t * t + u * u),
          W("l7", "%d × %d + %d × %d = %d" % (t, t, u, u, t * t + u * u))),
        B("So remember: the square of a number is the number times itself."),
    ]
    return Q("square_of", diff, text, ans, wrong, "Yes! %d × %d = %d." % (n, n, ans), hints, steps, beats)


# ── root_of ─────────────────────────────────────────────────────────────────

ENDS = {0: [0], 1: [1, 9], 4: [2, 8], 5: [5], 6: [4, 6], 9: [3, 7]}


def root_of(N, diff):
    r = isqrt_exact(N)
    assert r and 30 < r < 100
    T = r // 10
    pair = ENDS[N % 10]
    cands = [T * 10 + d for d in pair]
    mid = T * 10 + 5
    key = "ro%d" % N
    text = pick(key, ["Find the square root of %d." % N, "What is the square root of %d?" % N])
    other = [c for c in cands if c != r]
    wrong = distinct(r, [(other[0], "Check it: %d × %d = %d, not %d. Its last digit fits, so test both numbers that fit." % (other[0], other[0], other[0] ** 2, N)) if other else NONE,
                         S("%d ÷ 2" % N, "That halves %d: {sum}. A square root is the number that times itself makes %d." % (N, N)) if N % 2 == 0 else NONE,
                         (T * 10, "Check it: %d × %d = %d, which is less than %d." % (T * 10, T * 10, (T * 10) ** 2, N)),
                         (r + 2, "Check it: %d × %d = %d, which is more than %d." % (r + 2, r + 2, (r + 2) ** 2, N))])
    hints = ["Find two tens whose squares are just below and just above %d." % N,
             "Look at the last digit of %d: it tells you the last digit of the root." % N,
             similar([r], "A similar one: 1369 lies between 900 and 1600, ends in 9, and 37 × 37 = 1369.", "A similar one: 2116 lies between 1600 and 2500, ends in 6, and 46 × 46 = 2116.")]
    steps = [("%d × %d = %d and %d × %d = %d, so the root is between %d and %d." % (T * 10, T * 10, (T * 10) ** 2, T * 10 + 10, T * 10 + 10, (T * 10 + 10) ** 2, T * 10, T * 10 + 10), ""),
             ("%d ends in %d, so the root ends in %s." % (N, N % 10, " or ".join(str(d) for d in pair)), ""),
             ("%d × %d = %d, so the square root is %d." % (r, r, N, r), "")]
    beats = [
        B("We want the square root of %d. That means: which number, times itself, makes %d?" % (N, N), W("l1", "√%d = ?" % N, "given"), W("l2", "? × ? = %d" % N)),
        B("%d times %d is %d, and %d times %d is %d. Our %d lies in between, so the answer is between %d and %d." % (
            T * 10, T * 10, (T * 10) ** 2, T * 10 + 10, T * 10 + 10, (T * 10 + 10) ** 2, N, T * 10, T * 10 + 10),
          W("l3", "%d × %d = %d" % (T * 10, T * 10, (T * 10) ** 2)), W("l4", "%d × %d = %d" % (T * 10 + 10, T * 10 + 10, (T * 10 + 10) ** 2))),
    ]
    choices = [" or ".join(str(d) for d in ENDS[k]) for k in (1, 4, 6, 9, 5) if k != N % 10][:2]
    beats.append(ASK(key, "Now a clever clue. %d ends in %d. Which last digit gives a square that ends in %d?" % (N, N % 10, N % 10), " or ".join(str(d) for d in pair), choices,
                     "Square each digit and look at the last digit of the result. Only %s gives a square that ends in %d." % (" or ".join(str(d) for d in pair), N % 10)))
    beats.append(B("So the root is %s." % " or ".join(str(c) for c in cands), *[W("l5%d" % i, "%d × %d = %d" % (d, d, d * d)) for i, d in enumerate(pair)],
                   LB("l7", "try: %s" % " or ".join(str(c) for c in cands))))
    if len(cands) > 1:
        beats.append(ASK(key + "m", "Which one? %d times %d is %d. %d is %s than that, so which do we pick?" % (mid, mid, mid * mid, N, "less" if N < mid * mid else "more"),
                         r, [other[0], mid], "%d is %s than %d, so the root is %s than %d." % (N, "less" if N < mid * mid else "more", mid * mid, "less" if N < mid * mid else "more", mid),
                         W("lm", "%d × %d = %d" % (mid, mid, mid * mid))))
    ops, say = sq_lines(r, ["l8", "l9", "l10"])
    beats.append(B("Check %d. %s That is our number!" % (r, say), *ops))
    beats.append(B("So the square root of %d is %d." % (N, r), W("l11", str(r), "answer"), CIRC("l11", str(r))))
    beats.append(B("So remember: a square root undoes squaring. Ask which number, times itself, gives %d." % N))
    return Q("root_of", diff, text, r, wrong, "Yes! %d × %d = %d." % (r, r, N), hints, steps, beats)


# ── least_add / least_subtract ──────────────────────────────────────────────

def least_change(N, mode, diff):
    r = int(N ** 0.5)
    while r * r > N:
        r -= 1
    while (r + 1) * (r + 1) <= N:
        r += 1
    assert r * r <= N < (r + 1) ** 2 and r * r != N
    if mode == "add":
        s = r + 1
        ans = s * s - N
    else:
        s = r
        ans = N - s * s
    assert ans > 0
    lo, hi = r * r, (r + 1) ** 2
    key = "lc%d%s" % (N, mode)
    T = r // 10 * 10 if r >= 10 else r
    if mode == "add":
        text = pick(key, ["What is the least number that must be added to %d to make it a perfect square?" % N,
                          "Which smallest number should be added to %d so that the result is a square number?" % N])
        wrong = distinct(ans, [S("%d − %d" % (N, lo), "That takes away, down to the square below: {sum}. The question says add, so go up to the next square."),
                               S("%d ÷ %d" % (hi, s), "That is the number we square, not the number to add: {sum}, so %d × %d = %d." % (s, s, hi)),
                               S("%d − %d" % ((s + 1) ** 2, N), "That goes up to %d × %d = %d: {sum}. There is a nearer square, %d × %d = %d." % (s + 1, s + 1, (s + 1) ** 2, s, s, hi)),
                               (ans + 10, "Check it: %d + %d = %d, which is not a perfect square." % (N, ans + 10, hi + 10)) if not isqrt_exact(hi + 10) else NONE])
        given = "%d + ? = a square number" % N
    else:
        text = pick(key, ["What is the least number that must be subtracted from %d to get a perfect square?" % N,
                          "Which smallest number must be taken away from %d to leave a perfect square?" % N])
        wrong = distinct(ans, [S("%d − %d" % (hi, N), "That is the gap up to the next square: {sum}. The question says take away, so go down to the square below."),
                               S("%d ÷ %d" % (lo, r), "That is the number we square, not the number to take away: {sum}, so %d × %d = %d." % (r, r, lo)),
                               S("%d − %d" % (N, (r - 1) ** 2), "That goes down to %d × %d = %d: {sum}. There is a nearer square, %d × %d = %d." % (r - 1, r - 1, (r - 1) ** 2, r, r, lo)),
                               (ans + 10, "Check it: %d − %d = %d, which is not a perfect square." % (N, ans + 10, lo - 10)) if not isqrt_exact(lo - 10) else NONE])
        given = "%d − ? = a perfect square  (smallest ?)" % N
    hints = ["Find the perfect squares just below and just above %d." % N,
             ("The number to add is the gap up to the next square." if mode == "add" else "The number to take away is the gap down to the square just below."),
             similar([ans], "A similar one: 620 lies between 24 × 24 = 576 and 25 × 25 = 625.", "A similar one: 1700 lies between 41 × 41 = 1681 and 42 × 42 = 1764.")]
    steps = [("%d × %d = %d and %d × %d = %d." % (r, r, lo, r + 1, r + 1, hi), ""), ("%d lies between them." % N, ""),
             (("%d − %d = %d." % (hi, N, ans)) if mode == "add" else ("%d − %d = %d." % (N, lo, ans)), "")]
    beats = [B(("We add something to %d to reach a square number. So we need the first square above %d." % (N, N)) if mode == "add" else
               ("We take away as little as we can from %d, and we must land on a perfect square." % N), GIVEN("l1", given))]
    if T != r:
        beats.append(B("Where to start? %d times %d is %d, and %d times %d is %d." % (T, T, T * T, T + 10, T + 10, (T + 10) ** 2),
                       W("l2", "%d × %d = %d" % (T, T, T * T)), W("l3", "%d × %d = %d" % (T + 10, T + 10, (T + 10) ** 2))))
    ops, say = sq_lines(r, ["l4", "l4b", "l4c"])
    beats.append(B("Try %d. %s %s" % (r, say, "Still below %d." % N), *ops))
    ops2, say2 = sq_lines(r + 1, ["l5", "l6", "l7"])
    if mode == "add":
        beats.append(ASK(key, "%d is still below %d. What should we try next?" % (lo, N), "%d × %d" % (r + 1, r + 1), ["%d × %d" % (r - 1, r - 1), "%d × %d again" % (r, r)],
                         "We need a square above %d, so we go up one more." % N))
        beats.append(B("%d times %d: %s %s" % (r + 1, r + 1, say2, "That is above %d!" % N), *ops2))
    else:
        beats.append(B("And the next one, %d times %d: %s" % (r + 1, r + 1, say2), *ops2))
        beats.append(ASK(key, "Can we use %d?" % hi, "No, it is more than %d" % N, ["Yes, it is closer to %d" % N],
                         "We are taking away from %d, so the square must be less than %d." % (N, N)))
    if mode == "add":
        beats.append(B("The gap from %d up to %d is %d." % (N, hi, ans), W("l8", "%d − %d = %d" % (hi, N, ans)), W("l9", str(ans), "answer"), CIRC("l9", str(ans))))
        beats.append(B("Check: %d plus %d is %d, which is %d times %d." % (N, ans, hi, s, s), W("l10", "%d + %d = %d" % (N, ans, hi))))
        beats.append(B("Careful: landing near a square is not enough. A square has to be hit exactly."))
    else:
        beats.append(B("%d is above %d, so we cannot reach it by taking away. Our square is %d. %d minus %d is %d." % (hi, N, lo, N, lo, ans),
                       W("l8", "%d − %d = %d" % (N, lo, ans)), W("l9", str(ans), "answer"), CIRC("l9", str(ans))))
        beats.append(B("Check: %d minus %d is %d, which is %d times %d." % (N, ans, lo, r, r), W("l10", "%d − %d = %d" % (N, ans, lo))))
        beats.append(B("Careful: %d is the number we squared, not the number to subtract." % r))
    qtype = "least_add" if mode == "add" else "least_subtract"
    return Q(qtype, diff, text, ans, wrong, "Yes! %s" % (("%d + %d = %d = %d × %d." % (N, ans, hi, s, s)) if mode == "add" else ("%d − %d = %d = %d × %d." % (N, ans, lo, r, r))),
             hints, steps, beats)


# ── which_square ────────────────────────────────────────────────────────────

def which_square(nums, rule, diff):
    sq = [n for n in nums if isqrt_exact(n)]
    assert len(sq) == 1
    ans = sq[0]
    r = isqrt_exact(ans)
    key = "ws" + ",".join(map(str, nums))
    text = pick(key, ["Which of these numbers is a perfect square?", "Only one of these is a square number. Which one?"]) + "  " + ", ".join(map(str, nums))
    wrong = []
    for n in nums:
        if n == ans:
            continue
        if rule == "ends":
            note = "%d ends in %d, and no perfect square ends in %d." % (n, n % 10, n % 10) if n % 10 in (2, 3, 7, 8) else "%d is not a square: %d × %d = %d." % (n, isqrt_exact_floor(n), isqrt_exact_floor(n), isqrt_exact_floor(n) ** 2)
        elif rule == "zeros":
            z = len(str(n)) - len(str(n).rstrip("0"))
            note = ("%d ends in %d zero%s. A perfect square ends in an even number of zeros." % (n, z, "" if z == 1 else "s")) if z % 2 else "%d is not a square: %d × %d = %d." % (n, isqrt_exact_floor(n), isqrt_exact_floor(n), isqrt_exact_floor(n) ** 2)
        else:
            note = "%d ends in 5 but not in 25. Every square that ends in 5 ends in 25." % n if n % 100 != 25 else "%d is not a square." % n
        wrong.append((n, note))
    hints = ["Look at how each number ends.",
             {"ends": "A perfect square can only end in 0, 1, 4, 5, 6 or 9.", "zeros": "A perfect square always ends in an even number of zeros.",
              "fives": "A perfect square that ends in 5 always ends in 25."}[rule],
             similar([ans], "A similar one: of 2453, 2567, 2601 and 2718, only 2601 = 51 × 51 is a square.", "A similar one: of 3242, 3363, 3481 and 3597, only 3481 = 59 × 59 is a square.")]
    steps = [({"ends": "No perfect square ends in 2, 3, 7 or 8.", "zeros": "A perfect square ends in an even number of zeros.",
               "fives": "A perfect square that ends in 5 ends in 25."}[rule], ""),
             ("That rules out every choice except %d." % ans, ""), ("And %d × %d = %d, so %d is the perfect square." % (r, r, ans, ans), "")]
    row = "     ".join(map(str, nums))
    beats = [B("Only one of these 4 numbers is a perfect square. We can find it without long multiplying, just from how they end.",
               GIVEN("l1", "Which is a perfect square?"), LB("l2", row))]
    if rule == "ends":
        beats.append(B("Remember how squares end. Square the digits 0 to 9, and the last digits are only ever 0, 1, 4, 5, 6 or 9.", LB("l3", "squares end in:   0, 1, 4, 5, 6 or 9")))
        beats.append(ASK(key, "So which endings are impossible for a perfect square?", "2, 3, 7 and 8", ["5 and 6", "1, 4 and 9"],
                         "Squares can end in 0, 1, 4, 5, 6 or 9. The digits left over are 2, 3, 7 and 8, and no square ends in those."))
    elif rule == "zeros":
        beats.append(B("Here is a rule: when a perfect square ends in zeros, it ends in an even number of them.", LB("l3", "squares end in 0, 2 or 4 zeros, never 1 or 3")))
        beats.append(ASK(key, "So can a perfect square end in exactly 3 zeros?", "No", ["Yes"], "Each zero in the number being squared gives two zeros in the square. So the zeros always come in pairs."))
    else:
        beats.append(B("Here is a rule: any number ending in 5, times itself, ends in 25. Like 15 times 15 is 225, and 25 times 25 is 625.",
                       LB("l3", "15 × 15 = 225,   25 × 25 = 625")))
        beats.append(ASK(key, "So a perfect square that ends in 5 must end in which two digits?", "25", ["15", "55"],
                         "Look at 225 and 625. Both end in 25. Every square that ends in 5 does."))
    beats.append(B("So we can rule out the others.", *[STRIKE("l2", str(n)) for n, _ in wrong]))
    ops, say = sq_lines(r, ["l4", "l5", "l6"])
    beats.append(B("Only %d is left. And indeed, %s" % (ans, say), *ops, CIRC("l2", str(ans))))
    beats.append(B("So the perfect square is %d." % ans, W("l7", str(ans), "answer"), CIRC("l7", str(ans))))
    beats.append(B("Careful: a good ending does not prove a number is a square. But a bad ending proves it is not. That was enough here."))
    return Q("which_square", diff, text, ans, wrong, "Yes! %d × %d = %d." % (r, r, ans), hints, steps, beats, answer_check=lambda o: bool(isqrt_exact(int(o))))


def isqrt_exact_floor(n):
    r = int(n ** 0.5)
    while r * r > n:
        r -= 1
    while (r + 1) ** 2 <= n:
        r += 1
    return r


# ── rows_story ──────────────────────────────────────────────────────────────

def rows_story(kind, N, who, diff):
    key = "rs%s%d" % (kind, N)
    if kind == "row":
        r = isqrt_exact(N)
        assert r
        ans = r
        text = "%d %s stand in a square, with the same number in every row and every column. How many stand in each row?" % (N, who)
        given = "%d %s in a square. Each row = ?" % (N, who)
        wrong = distinct(ans, [S("%d ÷ 4" % N, "That shares %d among 4 sides: {sum}. A square arrangement means rows × columns = %d, with rows = columns." % (N, N)) if N % 4 == 0 else NONE,
                               S("%d ÷ 2" % N, "That halves %d: {sum}. We need the number that times itself makes %d." % (N, N)) if N % 2 == 0 else NONE,
                               (r + 1, "Check it: %d × %d = %d, which is more than %d." % (r + 1, r + 1, (r + 1) ** 2, N)),
                               (r - 1, "Check it: %d × %d = %d, which is less than %d." % (r - 1, r - 1, (r - 1) ** 2, N)),
                               (r + 10, "Check it: %d × %d = %d, which is far more than %d." % (r + 10, r + 10, (r + 10) ** 2, N))])
        T = r // 10 * 10
        beats = [
            B("%d %s stand in a square. We need the number in one row. That number, times itself, is %d." % (N, who, N), GIVEN("l1", given), LB("l2", "? × ? = %d" % N)),
            B("Try %d. %d times %d is %d. %s" % (T, T, T, T * T, "A bit too small." if T * T < N else ""), W("l3", "%d × %d = %d" % (T, T, T * T))),
            ASK(key, "%d ends in %d. Which number should we try?" % (N, N % 10), r, [c for c in (T * 10 // 10 + d for d in ENDS[N % 10]) if c != r][:1] + [T + 10],
                "The root ends in %s, and it is a little more than %d." % (" or ".join(str(d) for d in ENDS[N % 10]), T)),
        ]
        ops, say = sq_lines(r, ["l4", "l5", "l6"])
        beats.append(B("%d times %d: %s" % (r, r, say), *ops))
        beats.append(B("So each row has %d %s." % (r, who), W("l7", str(r), "answer"), CIRC("l7", str(r))))
        beats.append(B("Careful: a square arrangement means rows times columns, with the same number in both. It is not the number shared among four sides."))
        steps = [("Rows × columns = %d, with rows = columns." % N, ""), ("%d × %d = %d." % (r, r, N), ""), ("So each row has %d." % r, "")]
        hints = ["In a square arrangement, the number in a row times itself gives the total.", "Find the square root of %d." % N,
                 similar([ans], "A similar one: 784 children in a square: 28 × 28 = 784, so 28 in each row.", "A similar one: 1089 children in a square: 33 × 33 = 1089, so 33 in each row.")]
        note = "Yes! %d × %d = %d." % (r, r, N)
    else:
        r = isqrt_exact_floor(N)
        assert r * r != N
        lo, hi = r * r, (r + 1) ** 2
        if kind == "left":
            ans = N - lo
            text = "A teacher has %d %s. She makes them stand in the biggest square she can, with equal rows and columns. How many are left out?" % (N, who)
            given = "%d %s, biggest possible square. Left out = ?" % (N, who)
            wrong = distinct(ans, [S("%d − %d" % (hi, N), "That is how many more the next square, %d by %d, would need: {sum}. The question asks how many are left out." % (r + 1, r + 1)),
                                   S("%d ÷ %d" % (lo, r), "That is the number in each row: %d %s make %d rows, and {sum}. The question asks how many are left out." % (lo, who, r)),
                                   S("%d − %d" % (N, (r - 1) ** 2), "That uses a %d by %d square: {sum}. A bigger one, %d by %d, fits." % (r - 1, r - 1, r, r)),
                                   (ans + 1, "Check it: %d + %d = %d, not %d." % (lo, ans + 1, N + 1, N))])
        else:
            ans = hi - N
            text = "A gardener has %d plants. He wants to plant all of them in a square, with equal rows and columns. What is the least number of extra plants he needs?" % N
            given = "%d plants, all in a square. Extra plants needed = ?" % N
            wrong = distinct(ans, [S("%d − %d" % (N, lo), "That many would be left over in the smaller square, %d by %d: {sum}. He wants to use all of them, so he needs more." % (r, r)),
                                   S("%d ÷ %d" % (hi, r + 1), "That is the number in each row of the bigger square: {sum}, so %d × %d = %d. The question asks for the extra plants." % (r + 1, r + 1, hi)),
                                   S("%d − %d" % ((r + 2) ** 2, N), "That makes a %d by %d square: {sum}. A smaller one, %d by %d, is enough." % (r + 2, r + 2, r + 1, r + 1)),
                                   (ans + 1, "Check it: %d + %d = %d, which is not a perfect square." % (N, ans + 1, hi + 1))])
        beats = [
            B(("We make the biggest square we can from %d. Some will not fit. How many?" % N) if kind == "left" else
              ("All %d plants must go into a square, so we need the next square above %d." % (N, N)), GIVEN("l1", given)),
            B("A square has the same number in every row and column. So the number used is a perfect square."),
        ]
        ops, say = sq_lines(r, ["l2", "l2b", "l2c"])
        ops2, say2 = sq_lines(r + 1, ["l3", "l3b", "l3c"])
        beats.append(B("%d times %d: %s And %d times %d: %s" % (r, r, say, r + 1, r + 1, say2), *(ops + ops2)))
        if kind == "left":
            beats.append(ASK(key, "Which square can be made with %d?" % N, "%d by %d" % (r, r), ["%d by %d" % (r + 1, r + 1)],
                             "%d by %d needs %d, but there are only %d." % (r + 1, r + 1, hi, N)))
            beats.append(B("The rest are left out. %d minus %d is %d." % (N, lo, ans), W("l4", "%d − %d = %d" % (N, lo, ans)), W("l5", str(ans), "answer"), CIRC("l5", str(ans))))
            beats.append(B("Careful: %d is the number in each row, not the number left out." % r))
        else:
            beats.append(ASK(key, "%d is too small to hold %d plants. Which square do we need?" % (lo, N), "%d by %d" % (r + 1, r + 1), ["%d by %d" % (r, r)],
                             "All %d plants must fit, so the square must be at least %d. The next one is %d." % (N, N, hi)))
            beats.append(B("The gap from %d up to %d is %d." % (N, hi, ans), W("l4", "%d − %d = %d" % (hi, N, ans)), W("l5", str(ans), "answer"), CIRC("l5", str(ans))))
            beats.append(B("Careful: the smaller square would leave some plants out, but every plant must be used."))
        steps = [("%d × %d = %d and %d × %d = %d." % (r, r, lo, r + 1, r + 1, hi), ""), ("%d lies between them." % N, ""),
                 (("%d − %d = %d." % (N, lo, ans)) if kind == "left" else ("%d − %d = %d." % (hi, N, ans)), "")]
        hints = ["A square arrangement uses a perfect square number.", "Find the perfect squares just below and just above %d." % N,
                 similar([ans], "A similar one: 90 children: 9 × 9 = 81 fit, and 9 are left out.", "A similar one: 110 children: 10 × 10 = 100 fit, and 10 are left out.")]
        note = "Yes! That is %d." % ans
    return Q("rows_story", diff, text, ans, wrong, note, hints, steps, beats)


# ── next_square ─────────────────────────────────────────────────────────────

def next_square(n, step, style, diff):
    """style 'square' (a number squared is n², find (n + step)²) or 'tiles' (tiles to add for the next bigger square)."""
    key = "ns%d%d%s" % (n, step, style)
    if style == "square":
        m = n + step
        ans = m * m
        text = "The square of a number is %d. What is the square of the number that is 1 %s?" % (n * n, "more" if step > 0 else "less")
        given = "A number squared is %d. (The number %s 1) squared = ?" % (n * n, "+" if step > 0 else "−")
        sg = "+" if step > 0 else "−"
        wrong = distinct(ans, [S("%d %s 1" % (n * n, sg), "That changes the square by 1: {sum}. Change the number first, then square it."),
                               S("%d %s %d" % (n * n, sg, 2 * n), ("That adds two lots of %d but forgets to add 1: {sum}. In fact %d × %d = %d." if step > 0 else
                                                              "That takes away two lots of %d but forgets to add 1 back: {sum}. In fact %d × %d = %d.") % (n, m, m, ans)),
                               S("%d %s 1" % (n, sg), "That is the new number: {sum}. One more step: square it."),
                               S("%d × %d" % (n + 2 * step, n + 2 * step), "That changes the number by 2: {sum}. Change it by 1 only.")])
        hints = ["First find the number whose square is %d." % (n * n), "Change it by 1, then square it.",
                 similar([ans], "A similar one: a number squared is 196, so the number is 14, and 15 × 15 = 225.", "A similar one: a number squared is 289, so the number is 17, and 18 × 18 = 324.")]
        steps = [("%d × %d = %d, so the number is %d." % (n, n, n * n, n), ""), ("The new number is %d." % m, ""), ("%d × %d = %d." % (m, m, ans), "")]
        T = n // 10 * 10
        beats = [
            B("A number, squared, makes %d. We take the number that is 1 %s, and square that instead." % (n * n, "more" if step > 0 else "less"), GIVEN("l1", given)),
            ASK(key, "Which number, times itself, makes %d? A clue: %d times %d is %d and %d times %d is %d." % (n * n, T, T, T * T, T + 10, T + 10, (T + 10) ** 2), n,
                [n + 5 if (n + 5) != m else n + 4, n * n // 2] if (n * n) % 2 == 0 else [n + 5 if (n + 5) != m else n + 4, n + 10],
                "%d is between %d and %d, and its last digit tells us the last digit of the number." % (n * n, T * T, (T + 10) ** 2),
                W("l2", "%d × %d = %d" % (T, T, T * T)), W("l3", "%d × %d = %d" % (T + 10, T + 10, (T + 10) ** 2))),
            B("%d times %d is %d. So the number is %d." % (n, n, n * n, n), W("l4", "%d × %d = %d" % (n, n, n * n))),
            B("One %s than %d is %d." % ("more" if step > 0 else "less", n, m), W("l5", "%d %s 1 = %d" % (n, "+" if step > 0 else "−", m))),
        ]
        ops, say = sq_lines(m, ["l6", "l7", "l8"])
        beats.append(B("%d times %d: %s" % (m, m, say), *ops, W("l9", str(ans), "answer"), CIRC("l9", str(ans))))
        beats.append(B("Careful: change the number, not its square. %d %s 1 is %d, and that is not a square at all." % (n * n, "plus" if step > 0 else "minus", n * n + step),
                       LB("l10", "%d %s 1 = %d:  not a square" % (n * n, "+" if step > 0 else "−", n * n + step))))
        beats.append(B("So: go back to the number, change it, and then square again."))
        note = "Yes! The number is %d, and %d × %d = %d." % (n, m, m, ans)
    else:
        m = n + 1
        ans = m * m - n * n
        assert ans == 2 * n + 1
        text = "Rohan has made a square with %d small tiles. How many more tiles does he need to make the next bigger square?" % (n * n)
        given = "%d tiles in a square. Tiles for the next bigger square?" % (n * n)
        wrong = distinct(ans, [S("%d × %d" % (m, m), "That is the whole new square: {sum}. Take away the %d tiles he already has." % (n * n)),
                               S("%d + %d" % (n, n), "That adds one new row and one new column, {sum}, but forgets the corner tile."),
                               S("%d ÷ %d" % (n * n, n), "That is one new row only: each row has {sum} tiles. A new column and a corner tile are needed too."),
                               S("4 × %d" % m, "That goes round all four sides: {sum}. The square grows on two sides only.")])
        hints = ["First find how many tiles are in each row now.", "The next square has one more in each row and column.",
                 similar([ans], "A similar one: 49 tiles make 7 by 7; 8 by 8 needs 64, so 15 more.", "A similar one: 36 tiles make 6 by 6; 7 by 7 needs 49, so 13 more.")]
        steps = [("%d = %d × %d, so each row has %d tiles." % (n * n, n, n, n), ""), ("The next square is %d × %d = %d." % (m, m, m * m), ""),
                 ("%d − %d = %d more tiles." % (m * m, n * n, ans), "")]
        beats = [
            B("A square of %d tiles. To make the next bigger square, we add tiles. How many?" % (n * n), GIVEN("l1", given)),
            ASK(key, "How many tiles are in each row now?", n, [n * n // 4 if (n * n) % 4 == 0 and n * n // 4 != n else n + 2, n + 1],
                "%d is %d times %d, so each row has %d tiles." % (n * n, n, n, n)),
            B("%d times %d is %d, so each row has %d tiles." % (n, n, n * n, n), W("l2", "%d × %d = %d" % (n, n, n * n)),
              FIG("f1", {"kind": "grid", "rows": n, "cols": n, "dots": True, "note": "%d rows of %d" % (n, n)}) if n <= 12 else LB("l2b", "%d rows of %d" % (n, n))),
        ]
        ops, say = sq_lines(m, ["l3", "l4", "l5"])
        beats.append(B("The next bigger square has %d in each row. %s" % (m, say), *ops))
        beats.append(B("So he needs %d minus %d more tiles, which is %d." % (m * m, n * n, ans), W("l6", "%d − %d = %d" % (m * m, n * n, ans)), W("l7", str(ans), "answer"), CIRC("l7", str(ans))))
        beats.append(B("Check: one new row of %d, one new column of %d, and one corner tile. %d plus %d plus 1 is %d." % (n, n, n, n, ans), W("l8", "%d + %d + 1 = %d" % (n, n, ans))))
        beats.append(B("So the next square always needs the old row, the old column, and one corner more."))
        note = "Yes! %d − %d = %d." % (m * m, n * n, ans)
    return Q("next_square", diff, text, ans, wrong, note, hints, steps, beats)


# ── smallest_multiplier ─────────────────────────────────────────────────────

def smallest_multiplier(N, diff):
    f = pf(N)
    odd = sorted(p for p in set(f) if f.count(p) % 2)
    ans = 1
    for p in odd:
        ans *= p
    assert ans > 1 and isqrt_exact(N * ans)
    for k in range(2, ans):
        assert not isqrt_exact(N * k)
    assert not isqrt_exact(N * ans * ans)    # the "squares it" option's note says so
    root = isqrt_exact(N * ans)
    key = "sm%d" % N
    text = pick(key, ["What is the smallest number by which %d must be multiplied to get a perfect square?" % N,
                      "By which smallest number should %d be multiplied so that the product is a square number?" % N])
    small = min(f)
    wrong = distinct(ans, [(small, "Check it: %d × %d = %d, which is not a perfect square. The smallest prime factor is not always the answer." % (N, small, N * small)) if small != ans else NONE,
                           S("%d × %d" % (ans, ans), "That squares %d: {sum}. But %d × %d = %d, which is not a perfect square. The prime without a partner is needed only once: %d × %d = %d = %d × %d." % (ans, N, ans * ans, N * ans * ans, N, ans, N * ans, root, root)),
                           (N, "%d is the number in the question. %d × %d is a perfect square, but a much smaller number works." % (N, N, N)),
                           (ans + 1, "Check it: %d × %d = %d, which is not a perfect square." % (N, ans + 1, N * (ans + 1))) if not isqrt_exact(N * (ans + 1)) else NONE])
    hints = ["Break %d into prime factors." % N, "In a perfect square every prime factor comes in pairs. Find the prime without a partner.",
             similar([ans], "A similar one: 72 = 2 × 2 × 2 × 3 × 3. One 2 has no partner, so multiply by 2: 144 = 12 × 12.",
                     "A similar one: 50 = 2 × 5 × 5. The 2 has no partner, so multiply by 2: 100 = 10 × 10.")]
    fs = " × ".join(map(str, f))
    steps = [("%d = %s." % (N, fs), ""), ("The prime%s without a partner: %s." % ("s" if len(odd) > 1 else "", " and ".join(map(str, odd))), ""),
             ("So multiply by %d: %d × %d = %d = %d × %d." % (ans, N, ans, N * ans, root, root), "")]
    beats = [
        B("We multiply %d by the smallest number we can, so that the answer is a perfect square." % N, GIVEN("l1", "%d × ? = a perfect square  (smallest ?)" % N)),
        B("First break %d into prime factors." % N, W("l2", "%d = %s" % (N, fs))),
        ASK(key, "In a perfect square, how do the prime factors come?", "in pairs", ["one of each", "in threes"],
            "A square is a number times itself, so every prime appears twice as often: in pairs."),
        B("Pair them up. Every prime with a partner is fine. %s left without a partner." % ("%d is" % odd[0] if len(odd) == 1 else "%s are" % " and ".join(map(str, odd))),
          *[{"op": "mark", "line": "l2", "target": t, "shape": "circle"} for t in token_targets("%d = %s" % (N, fs), odd)]),
        B("So we multiply by %s, which is %d." % (" times ".join(map(str, odd)), ans) if len(odd) > 1 else "So we multiply by %d." % ans,
          *([W("l3", "%s = %d" % (" × ".join(map(str, odd)), ans))] if len(odd) > 1 else [])),
        B("%d times %d is %d, and %d times %d is %d. It is a perfect square!" % (N, ans, N * ans, root, root, N * ans),
          W("l4", "%d × %d = %d" % (N, ans, N * ans)), W("l5", "%d × %d = %d" % (root, root, N * ans)), W("l6", str(ans), "answer"), CIRC("l6", str(ans))),
        B("Careful: the smallest prime factor is not always the answer. Only the primes without a partner matter."),
    ]
    return Q("smallest_multiplier", diff, text, ans, wrong, "Yes! %d × %d = %d = %d × %d." % (N, ans, N * ans, root, root), hints, steps, beats)


# ── odd_sum ─────────────────────────────────────────────────────────────────

def odd_sum(last, diff):
    assert last % 2 == 1
    count = (last + 1) // 2
    ans = count * count
    assert ans == sum(range(1, last + 1, 2))
    key = "os%d" % last
    text = "Look at the pattern: 1 + 3 = 4, 1 + 3 + 5 = 9, 1 + 3 + 5 + 7 = 16. What is the sum 1 + 3 + 5 + ... + %d?" % last
    wrong = distinct(ans, [S("%d × %d" % (last, last), "That squares the last number: {sum}. The pattern squares how many odd numbers there are."),
                           S("%d × %d" % (count + 1, count + 1), "That counts one odd number too many: {sum}. There are %d from 1 to %d." % (count, last)),
                           S("%d × %d" % (count - 1, count - 1), "That counts one odd number too few: {sum}. There are %d from 1 to %d." % (count, last)),
                           S("(%d + 1) ÷ 2" % last, "That is how many odd numbers there are: {sum}. One more step: square it.")])
    hints = ["The answers 4, 9, 16 are squares.", "Count how many odd numbers there are from 1 to %d, then square that count." % last,
             similar([ans], "A similar one: 1 + 3 + 5 + ... + 19 has 10 odd numbers, so the sum is 10 × 10 = 100.",
                     "A similar one: 1 + 3 + 5 + ... + 23 has 12 odd numbers, so the sum is 12 × 12 = 144.")]
    steps = [("The sum of the first few odd numbers is their count times itself.", ""), ("From 1 to %d there are (%d + 1) ÷ 2 = %d odd numbers." % (last, last, count), ""),
             ("%d × %d = %d." % (count, count, ans), "")]
    beats = [
        B("A pattern is given, and we use it to add all the odd numbers from 1 to %d. No long adding needed!" % last,
          GIVEN("l1", "1 + 3 = 4,   1 + 3 + 5 = 9,   1 + 3 + 5 + 7 = 16"), W("l2", "1 + 3 + 5 + ... + %d = ?" % last)),
        B("Look at the answers: 4, 9, 16. Those are 2 times 2, 3 times 3 and 4 times 4. All squares!", LB("l3", "4 = 2 × 2      9 = 3 × 3      16 = 4 × 4")),
        ASK(key, "1 plus 3 plus 5 has 3 numbers, and its sum is 3 times 3. So what gets squared?", "how many numbers are added", ["the last number added", "the first number"],
            "With 3 odd numbers the sum is 3 times 3. With 4 odd numbers it is 4 times 4. So we square how many numbers are added."),
        B("The sum is the count of odd numbers, times itself. So we need to know how many odd numbers there are from 1 to %d." % last,
          FIG("f1", {"kind": "grid", "rows": 4, "cols": 4, "dots": True, "note": "1 + 3 + 5 + 7 builds a 4 by 4 square"})),
        B("From 1 to %d there are %d numbers, and half of them are odd. Half of %d is %d." % (last + 1, last + 1, last + 1, count),
          LB("l4", "1 to %d:  %d numbers, half are odd" % (last + 1, last + 1)), W("l5", "%d ÷ 2 = %d" % (last + 1, count))),
        B("So there are %d odd numbers, and the sum is %d times %d, which is %d." % (count, count, count, ans), W("l6", "%d × %d = %d" % (count, count, ans)),
          W("l7", str(ans), "answer"), CIRC("l7", str(ans))),
        B("The trap is to square the last number, %d. The pattern squares the count, not the last number." % last),
    ]
    return Q("odd_sum", diff, text, ans, wrong, "Yes! There are %d odd numbers, and %d × %d = %d." % (count, count, count, ans), hints, steps, beats)


def items():
    out = []
    for n, d in [(43, "Easy"), (48, "Medium"), (56, "Medium"), (73, "Hard")]:   # 43, not 37: "Find the square of 37." is a Grade 8 question
        out.append(square_of(n, d))
    for N, d in [(1764, "Medium"), (2809, "Hard"), (3136, "Medium"), (7569, "Hard")]:
        out.append(root_of(N, d))
    for N, d in [(850, "Easy"), (1400, "Medium"), (2000, "Hard"), (3500, "Hard"), (4900 + 17, "Hard")]:
        out.append(least_change(N, "add", d))
    for N, d in [(800, "Medium"), (1500, "Medium"), (2600, "Medium"), (4000, "Hard"), (6000, "Hard")]:
        out.append(least_change(N, "subtract", d))
    for nums, rule, d in [([2138, 2209, 2327, 2453], "ends", "Medium"), ([3728, 3843, 3969, 4052], "ends", "Medium"),
                          ([36000, 3600, 360, 3600000], "zeros", "Hard"), ([1345, 2415, 1225, 3565], "fives", "Hard")]:
        out.append(which_square(nums, rule, d))
    for kind, N, who, d in [("row", 1296, "soldiers", "Easy"), ("row", 2025, "chairs", "Hard"), ("left", 520, "children", "Medium"), ("more", 700, "plants", "Hard")]:
        out.append(rows_story(kind, N, who, d))
    for n, step, style, d in [(19, 1, "square", "Medium"), (24, -1, "square", "Hard"), (9, 1, "tiles", "Easy"), (15, 1, "tiles", "Medium")]:
        out.append(next_square(n, step, style, d))
    for N, d in [(180, "Hard"), (252, "Hard"), (98, "Medium"), (75, "Medium")]:
        out.append(smallest_multiplier(N, d))
    for last, d in [(29, "Medium"), (47, "Medium"), (61, "Hard")]:
        out.append(odd_sum(last, d))
    return out
