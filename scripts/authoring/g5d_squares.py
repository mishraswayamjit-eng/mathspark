"""Grade 5 Square Numbers & Roots: Easy questions (the Easy round, G5D), computed here.

Types: the side of a square from its 4-digit area (a square root), a difference of two squares
by (a + b) × (a − b), how many whole numbers lie between two squares, the square of a number
just below or above 100, how many square tiles cover a square floor, and the square of a
one-place decimal (the area of a small square). Each is one step or a simple two-step in a story
or with a stated method, on the Grade 5 syllabus.

Every answer is computed exactly and derived a second, independent way (a square root by
math.isqrt and by pairing prime factors; a difference of squares by squaring both numbers; a
count between squares by listing; a square near 100 by direct multiplication; tiles by counting
rows and columns; a decimal square with Fraction), and need() stops the build if the two
disagree. Each wrong choice is a slip (text, note, calc): `calc` is the slip's arithmetic with the
question's numbers, recomputed from the string by the build (examlib.strict_problems).
"""
import collections
import math
import re
from fractions import Fraction as F

from examlib import ASK, B, MARK, W, Retry, n, need, person, retry_unless
from examlib import item as _item

NODE = "gr5_squares"

_NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def _nums(s):
    return {x.replace(",", "") for x in _NUM.findall(s)}


def item(*, q, ans, wrong, **kw):
    """examlib.item, keeping only slips whose note never names a number of the answer."""
    a = _nums(ans)
    seen, kept = {ans}, []
    for w in wrong:
        if w[0] in seen or (_nums(w[1]) & a):
            continue
        seen.add(w[0])
        kept.append(w)
    if len(kept) < 3:
        raise Retry()
    return _item(q=q, ans=ans, wrong=kept, **kw)


def ic(x):
    """A whole number with Indian commas: 968; 2,353; 1,48,650."""
    x = int(x)
    need(x >= 0, "ic takes whole numbers")
    s = str(x)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts + [tail])


def prime_factors(x):
    out, p = [], 2
    while p * p <= x:
        while x % p == 0:
            out.append(p)
            x //= p
        p += 1
    if x > 1:
        out.append(x)
    return out


def root_by_pairs(x):
    """The square root of a perfect square by pairing its prime factors (None if it is not a square)."""
    c = collections.Counter(prime_factors(x))
    if any(v % 2 for v in c.values()):
        return None
    r = 1
    for p, v in c.items():
        r *= p ** (v // 2)
    return r


# ── 1. The side of a square from its area (Easy) ─────────────────────────────

def e_side(rng, k):
    tpl = "ab"[k % 2]
    s = rng.randrange(24, 79, 2)
    retry_unless(s % 10 != 0)
    A = s * s
    need(math.isqrt(A) == s and root_by_pairs(A) == s, "square root two ways")
    lo = (s // 10) * 10
    hi = lo + 10
    ends = [x for x in range(10) if (x * x) % 10 == A % 10]
    need(s % 10 in ends and len(ends) == 2, "last digit of the root")
    if tpl == "a":
        q = "A square garden has an area of %s sq m. How long is each side of the garden?" % ic(A)
        place = "garden"
    else:
        q = "The floor of a square hall has an area of %s sq m. What is the length of one side of the hall?" % ic(A)
        place = "hall"
    m = lambda v: "%s m" % ic(v)
    wrong = [
        (m(A // 4), "This divides the area by 4, as if it were the distance all the way round. The side times itself makes the area.",
         "%d ÷ 4" % A),
        (m(A // 2), "This halves the area. The side is the number that, multiplied by itself, makes %s." % ic(A), "%d ÷ 2" % A),
        (m(4 * s), "This is the distance all the way round, 4 sides. The question asks for one side.", "4 × %d" % s),
    ]
    hints = [
        "The area of a square is side × side, so look for the number that times itself makes %s." % ic(A),
        "%s lies between %d × %d = %s and %d × %d = %s. Its last digit tells you how the side ends."
        % (ic(A), lo, lo, ic(lo * lo), hi, hi, ic(hi * hi)),
        "A similar one: an area of 324 sq m gives a side of 18 m, because 18 × 18 = 324.",
    ]
    steps = [
        "Area of a square = side × side, so side × side = %s." % ic(A),
        "%d × %d = %s and %d × %d = %s, so the side is between %d and %d." % (lo, lo, ic(lo * lo), hi, hi, ic(hi * hi), lo, hi),
        "%s ends in %d, so the side ends in %d or %d: %d × %d = %s." % (ic(A), A % 10, ends[0], ends[1], s, s, ic(A)),
        "So each side is %d m." % s,
    ]
    beats = [
        B("A square %s covers %s square metres. How long is one side?" % (place, ic(A)),
          W("q", "Square, area %s sq m" % ic(A), "given", True), W("q2", "Side = ?", label=True)),
        B("How do we get the area of a square from its side?",
          ask=ASK(["side times side", "4 times the side", "side plus side"], 0,
                  "A square's area is its side multiplied by itself.", rot=k)),
        B("So we want the number that times itself makes %s. Try round numbers first." % ic(A),
          W("s1", "%d × %d = %d" % (lo, lo, lo * lo)), W("s2", "%d × %d = %d" % (hi, hi, hi * hi))),
        B("%s is between them, so the side is between %d and %d. It ends in %d, so the side ends in %d or %d."
          % (ic(A), lo, hi, A % 10, ends[0], ends[1]), W("s3", "Side ends in %d or %d" % (ends[0], ends[1]), label=True)),
        B("Try %d: %d times %d is %s." % (s, s, s, ic(A)),
          W("s4", "%d × %d = %d" % (s, s, A)), W("ans", "Side = %d m" % s, "answer", True), MARK("ans", "%d" % s)),
        B("Check the other choice: %d times %d is not %s, so %d is the one." % (lo + (ends[0] if ends[0] != s % 10 else ends[1]),
                                                                               lo + (ends[0] if ends[0] != s % 10 else ends[1]), ic(A), s),
          W("c1", "%d × %d ≠ %d" % ((lo + (ends[0] if ends[0] != s % 10 else ends[1]),) * 2 + (A,)))),
        B("So each side of the %s is %d metres. The side of a square is the square root of its area." % (place, s)),
    ]
    note = "Yes! %d × %d = %s, so each side is %d m." % (s, s, ic(A), s)
    return tpl, item(q=q, ans=m(s), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("side", s))


# ── 2. A difference of two squares (Easy) ────────────────────────────────────

def e_diff(rng, k):
    tpl = "ab"[k % 2]
    a = rng.randrange(31, 99)
    gap = rng.randrange(2, 7)
    b = a - gap
    S = a + b
    ans = S * gap
    need(a * a - b * b == ans, "difference of squares two ways")
    if tpl == "a":
        q = ("A square courtyard has sides of %d m. In the middle of it is a square pond with sides of %d m. "
             "What area of the courtyard is left around the pond?" % (a, b))
        fmt = lambda v: "%s sq m" % ic(v)
        close = "So the area left is %s sq m." % ic(ans)
    else:
        q = ("Without working out either square on its own, use the difference of two squares to find the value of %d² − %d²." % (a, b))
        fmt = ic
        close = "So %d² − %d² = %s." % (a, b, ic(ans))
    wrong = [
        (fmt(gap * gap), "This squares the difference of the two numbers. %d² − %d² is (%d + %d) × (%d − %d), not (%d − %d)²."
         % (a, b, a, b, a, b, a, b), "(%d − %d) × (%d − %d)" % (a, b, a, b)),
        (fmt(S), "This is only %d + %d. It still has to be multiplied by %d − %d." % (a, b, a, b), "%d + %d" % (a, b)),
        (fmt(a * a - b), "This squares %d but takes away only %d, not %d × %d." % (a, b, b, b), "%d × %d − %d" % (a, a, b)),
    ]
    hints = [
        "A difference of two squares splits into a sum times a difference.",
        "%d² − %d² = (%d + %d) × (%d − %d)." % (a, b, a, b, a, b),
        "A similar one: 25² − 23² = (25 + 23) × (25 − 23) = 48 × 2 = 96.",
    ]
    steps = [
        "%d² − %d² = (%d + %d) × (%d − %d)." % (a, b, a, b, a, b),
        "%d + %d = %d and %d − %d = %d." % (a, b, S, a, b, gap),
        "%d × %d = %s." % (S, gap, ic(ans)),
        close,
    ]
    beats = [
        B(("The area left is the courtyard's area take away the pond's: %d squared take away %d squared." if tpl == "a" else
           "We want %d squared take away %d squared, without squaring either one.") % (a, b),
          W("q", "%d² − %d²" % (a, b), "given", True), W("q2", "Value = ?", label=True)),
        B("A difference of two squares can be written another way. Which?",
          ask=ASK(["(%d + %d) × (%d − %d)" % (a, b, a, b), "(%d − %d) × (%d − %d)" % (a, b, a, b), "(%d + %d) × (%d + %d)" % (a, b, a, b)], 0,
                  "The difference of two squares is the sum of the two numbers times their difference.", rot=k)),
        B("So it is %d plus %d, times %d minus %d." % (a, b, a, b), W("s1", "%d² − %d² = (%d + %d) × (%d − %d)" % (a, b, a, b, a, b))),
        B("%d plus %d is %d, and %d minus %d is %d." % (a, b, S, a, b, gap),
          W("s2", "%d + %d = %d" % (a, b, S)), W("s3", "%d − %d = %d" % (a, b, gap))),
        B("%d times %d is %s." % (S, gap, ic(ans)),
          W("s4", "%d × %d = %d" % (S, gap, ans)), W("ans", "Value = %s" % ic(ans), "answer", True), MARK("ans", ic(ans))),
        B("Check the long way: %d squared is %s and %d squared is %s; the gap is %s."
          % (a, ic(a * a), b, ic(b * b), ic(ans)),
          W("c1", "%d × %d = %d" % (a, a, a * a)), W("c2", "%d × %d = %d" % (b, b, b * b)), W("c3", "%d − %d = %d" % (a * a, b * b, ans))),
        B("%s Sum times difference saves two long squares." % close.replace("²", " squared").replace("−", "minus").replace("=", "is")
          .replace("sq m", "square metres")),
    ]
    note = "Yes! (%d + %d) × (%d − %d) = %d × %d = %s." % (a, b, a, b, S, gap, ic(ans))
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("diff", a, b))


# ── 3. Whole numbers between two squares (Easy) ──────────────────────────────

def e_between(rng, k):
    tpl = "ab"[k % 2]
    m0 = rng.randrange(15, 41)
    m1 = m0 + (1 if tpl == "a" else 2)
    N1, N2 = m0 * m0, m1 * m1
    gap = N2 - N1
    ans = gap - 1
    need(len(range(N1 + 1, N2)) == ans and ans == (2 * m0 if tpl == "a" else 4 * m0 + 3), "count between squares two ways")
    if tpl == "a":
        name, he, _his, _ = person(rng)
        q = ("%s writes down every whole number that is bigger than %d² and smaller than %d². How many numbers does %s write?"
             % (name, m0, m1, he))
    else:
        q = "How many whole numbers are there that are greater than %d² but less than %d²?" % (m0, m1)
    wrong = [
        (ic(gap), "This is the gap %s − %s. It counts %s itself; the numbers strictly between are one fewer." % (ic(N2), ic(N1), ic(N2)),
         "%d − %d" % (N2, N1)),
        (ic(gap - 2), "This takes away 2 for the two ends, but the gap %s − %s already leaves out %s." % (ic(N2), ic(N1), ic(N1)),
         "%d − %d − 2" % (N2, N1)),
        (ic(gap + 1), "This counts both %s and %s. The question wants only the numbers between them." % (ic(N1), ic(N2)),
         "%d − %d + 1" % (N2, N1)),
    ]
    hints = [
        "Work out the two squares first, then count the whole numbers strictly between them.",
        "%d² = %d × %d and %d² = %d × %d. Neither square itself is counted." % (m0, m0, m0, m1, m1, m1),
        "A similar one: between 5² = 25 and 6² = 36 lie 26 to 35, which is 36 − 25 − 1 = 10 numbers.",
    ]
    steps = [
        "The squares are %d × %d = %s and %d × %d = %s." % (m0, m0, ic(N1), m1, m1, ic(N2)),
        "The numbers between them run from %s up to %s." % (ic(N1 + 1), ic(N2 - 1)),
        "How many = %s − %s − 1 = %d − 1 = %d." % (ic(N2), ic(N1), gap, ans),
        "So there are %d whole numbers." % ans,
    ]
    beats = [
        B("We count the whole numbers between %d squared and %d squared, leaving out both squares." % (m0, m1),
          W("q", "Between %d² and %d²" % (m0, m1), "given", True), W("q2", "How many = ?", label=True)),
        B("First the squares: %d times %d is %s, and %d times %d is %s." % (m0, m0, ic(N1), m1, m1, ic(N2)),
          W("s1", "%d × %d = %d" % (m0, m0, N1)), W("s2", "%d × %d = %d" % (m1, m1, N2))),
        B("The gap from %s to %s is %s. Does that count the numbers between them?" % (ic(N1), ic(N2), ic(gap)),
          W("s3", "%d − %d = %d" % (N2, N1, gap)),
          ask=ASK(["no, it is one too many", "yes, exactly", "no, it is one too few"], 0,
                  "Counting up from %s to %s lands on %s itself, which is not between, so take 1 away." % (ic(N1), ic(N2), ic(N2)), rot=k)),
        B("So take 1 away: %s minus 1 is %d." % (ic(gap), ans),
          W("s4", "%d − 1 = %d" % (gap, ans)), W("ans", "How many = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check: the numbers run from %s up to %s, and %s minus %s plus 1 is %d." % (ic(N1 + 1), ic(N2 - 1), ic(N2 - 1), ic(N1 + 1), ans),
          W("c1", "%d − %d + 1 = %d" % (N2 - 1, N1 + 1, ans))),
        B("So there are %d whole numbers between the two squares. The gap counts one end, so take 1 away." % ans),
    ]
    note = "Yes! %s − %s = %d, and taking away 1 for %s itself leaves %d." % (ic(N2), ic(N1), gap, ic(N2), ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("between", tpl, m0))


# ── 4. The square of a number just below or above 100 (Easy) ─────────────────

def e_near100(rng, k):
    tpl = "ab"[k % 2]
    d = rng.randrange(2, 10)
    sign = -1 if tpl == "a" else 1
    x = 100 + sign * d
    T = 2 * 100 * d
    D = d * d
    ans = x * x
    need(ans == 10000 + sign * T + D, "square near 100 two ways")
    op, said = ("−", "minus") if sign < 0 else ("+", "plus")
    if tpl == "a":
        q = ("A square floor is covered with %d rows of tiles, with %d tiles in each row. How many tiles cover the floor?" % (x, x))
        fmt = ic
        close = "So %s tiles cover the floor." % ic(ans)
    else:
        q = "A square field measures %d m on each side. What is the area of the field?" % x
        fmt = lambda v: "%s sq m" % ic(v)
        close = "So the area of the field is %s sq m." % ic(ans)
    wrong = [
        (fmt(10000 + sign * T), "This forgets the last part, %d × %d, which is added on at the end." % (d, d),
         "10,000 %s %s" % (op, ic(T))),
        (fmt(10000 + sign * 100 * d + D), "This uses 100 × %d once. The middle part is 2 × 100 × %d, because %d is used twice." % (d, d, d),
         "10,000 %s 100 × %d + %d × %d" % (op, d, d, d)),
        (fmt(10000 - D if sign < 0 else 10000 + D), "This leaves out the middle part, 2 × 100 × %d. Squaring %d %s %d is not just 100 × 100 %s %d × %d."
         % (d, 100, said, d, said, d, d), "10,000 %s %d × %d" % (op, d, d)),
    ]
    hints = [
        "Write %d as 100 %s %d: squaring numbers near 100 is easier that way." % (x, op, d),
        "(100 %s %d) × (100 %s %d) = 100 × 100 %s 2 × 100 × %d + %d × %d." % (op, d, op, d, op, d, d, d),
        "A similar one: 99 × 99 = 10,000 − 200 + 1 = 9,801.",
    ]
    steps = [
        "%d = 100 %s %d, so %d × %d = 100 × 100 %s 2 × 100 × %d + %d × %d." % (x, op, d, x, x, op, d, d, d),
        "100 × 100 = 10,000; 2 × 100 × %d = %s; %d × %d = %d." % (d, ic(T), d, d, D),
        "%d × %d = 10,000 %s %s + %d = %s." % (x, x, op, ic(T), D, ic(ans)),
        close,
    ]
    beats = [
        B("We want %d times %d. %d is close to a hundred, so we can use that." % (x, x, x),
          W("q", "%d × %d" % (x, x), "given", True), W("q2", "Value = ?", label=True)),
        B("How can we write %d using 100?" % x,
          ask=ASK(["100 %s %d" % (op, d), "100 %s %d" % ("+" if sign < 0 else "−", d), "10 × %d" % d], 0,
                  "%d is %d %s 100, so it is 100 %s %d." % (x, d, "less than" if sign < 0 else "more than", said, d), rot=k)),
        B("Then %d times %d is 100 times 100, %s 2 times 100 times %d, plus %d times %d." % (x, x, said, d, d, d),
          W("s1", "%d × %d = 100 × 100 %s 2 × 100 × %d + %d × %d" % (x, x, op, d, d, d))),
        B("The three parts are 10,000, then %s, then %d." % (ic(T), D),
          W("s2", "100 × 100 = 10,000"), W("s3", "2 × 100 × %d = %s" % (d, ic(T))), W("s4", "%d × %d = %d" % (d, d, D))),
        B("Put them together: 10,000 %s %s plus %d is %s." % (said, ic(T), D, ic(ans)),
          W("s5", "10,000 %s %s + %d = %s" % (op, ic(T), D, ic(ans))), W("ans", "Value = %s" % ic(ans), "answer", True), MARK("ans", ic(ans))),
        B("Check: %d times %d, worked the long way, is %s too." % (x, x, ic(ans)), W("c1", "%d × %d = %s" % (x, x, ic(ans)))),
        B("%s Near 100, use 100 and fix up the difference." % close.replace("sq m", "square metres")),
    ]
    note = "Yes! 10,000 %s %s + %d = %s." % (op, ic(T), D, ic(ans))
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("near100", x))


# ── 5. Square tiles on a square floor (Easy) ─────────────────────────────────

def e_tiles(rng, k):
    tpl = "ab"[k % 2]
    L = rng.randrange(3, 10)
    t = rng.choice([20, 25, 30, 40, 50, 60])
    cm = L * 100
    retry_unless(cm % t == 0)
    p = cm // t
    retry_unless(10 <= p <= 40)
    ans = p * p
    need(len(range(0, cm, t)) ** 2 == ans and F(cm * cm, t * t) == ans, "tiles two ways")
    if tpl == "a":
        q = ("A square room is %d m long on each side. Its floor is covered with square tiles of side %d cm, with no gaps "
             "and no cutting. How many tiles are needed?" % (L, t))
        thing, where = "tiles", "floor"
    else:
        q = ("A square courtyard with sides of %d m is paved with square stones of side %d cm, with no gaps. "
             "How many stones are used?" % (L, t))
        thing, where = "stones", "courtyard"
    wrong = [
        (ic(p), "This is one row of %s along one side. There are %d such rows." % (thing, p), "%d × 100 ÷ %d" % (L, t)),
        (ic(2 * p), "This adds the %s along two sides. They fill the whole %s, so multiply rows by columns." % (thing, where),
         "%d × 100 ÷ %d × 2" % (L, t)),
        (ic(4 * p), "This counts the %s round the edge only. The whole %s is covered." % (thing, where), "4 × %d × 100 ÷ %d" % (L, t)),
    ]
    hints = [
        "Change the side to centimetres first, so both lengths are in the same unit.",
        "Find how many %s fit along one side, then remember the %s is a square of rows and columns." % (thing, where),
        "A similar one: a 2 m square floor with 50 cm tiles has 200 ÷ 50 = 4 tiles a side, so 4 × 4 = 16 tiles.",
    ]
    steps = [
        "Change metres to centimetres: %d × 100 = %d cm." % (L, cm),
        "%s along one side = %d ÷ %d = %d." % (thing.capitalize(), cm, t, p),
        "%s = %d × %d = %s." % (thing.capitalize(), p, p, ic(ans)),
        "So %s %s are needed." % (ic(ans), thing),
    ]
    beats = [
        B("A square %s %d metres long on each side is covered with square %s %d centimetres wide. How many?" % (where, L, thing, t),
          W("q", "Square %s %d m; %s %d cm" % (where, L, thing, t), "given", True), W("q2", "%s = ?" % thing.capitalize(), label=True)),
        B("The two lengths use different units. %d metres is %d times 100, which is %d centimetres." % (L, L, cm),
          W("s1", "%d × 100 = %d" % (L, cm))),
        B("Along one side, %d divided by %d is %d %s." % (cm, t, p, thing), W("s2", "%d ÷ %d = %d" % (cm, t, p))),
        B("The %s has %d rows with %d %s in each. What do we do with the two numbers?" % (where, p, p, thing),
          ask=ASK(["multiply them", "add them"], 0, "Rows of equal length: the number of rows times the number in each row.", rot=k)),
        B("%d times %d is %s." % (p, p, ic(ans)),
          W("s3", "%d × %d = %s" % (p, p, ic(ans))), W("ans", "%s = %s" % (thing.capitalize(), ic(ans)), "answer", True), MARK("ans", ic(ans))),
        B("Check with areas: the %s is %d times %d square centimetres, and each piece is %d times %d. Dividing gives %s too."
          % (where, cm, cm, t, t, ic(ans)), W("c1", "(%d × %d) ÷ (%d × %d) = %s" % (cm, cm, t, t, ic(ans)))),
        B("So %s %s are needed. Same units first, then rows times columns." % (ic(ans), thing)),
    ]
    note = "Yes! %d ÷ %d = %d a side, and %d × %d = %s." % (cm, t, p, p, p, ic(ans))
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("tiles", L, t))


# ── 6. The square of a one-place decimal (Easy) ──────────────────────────────

def e_decimal(rng, k):
    tpl = "ab"[k % 2]
    X = rng.randrange(2, 10) if tpl == "a" else rng.randrange(11, 20)
    x = F(X, 10)
    D = X * X
    ans = x * x
    need(F(D, 100) == ans, "decimal square two ways")
    if tpl == "a":
        q = "A square tile has sides of %s m. What is the area of the tile, in square metres?" % n(x)
        thing = "tile"
    else:
        name, he, his, _ = person(rng)
        q = "%s's room has a square carpet with sides of %s m. What is the area of the carpet, in square metres?" % (name, n(x))
        thing = "carpet"
    fmt = lambda v: "%s sq m" % n(v)
    wrong = [
        (fmt(x * 2), "This doubles %s instead of multiplying it by itself." % n(x), "%s × 2" % n(x)),
        (fmt(F(D, 10)), "This puts only one digit after the decimal point. %s × %s has two decimal places, one from each %s."
         % (n(x), n(x), n(x)), "%d ÷ 10" % D),
        (fmt(x * 4), "This is the distance all the way round, 4 sides. Area is side × side.", "4 × %s" % n(x)),
    ]
    hints = [
        "The area of a square is side × side.",
        "Multiply %d × %d first, then place the decimal point: each %s has one decimal place." % (X, X, n(x)),
        "A similar one: 0.4 × 0.4 = 0.16, because 4 × 4 = 16 and the answer needs two decimal places.",
    ]
    steps = [
        "Area of a square = side × side = %s × %s." % (n(x), n(x)),
        "Without the decimal points, %d × %d = %d." % (X, X, D),
        "Each %s has one decimal place, so the answer has two: %s × %s = %s." % (n(x), n(x), n(x), n(ans)),
        "So the area is %s sq m." % n(ans),
    ]
    beats = [
        B("A square %s has sides of %s metres. What is its area?" % (thing, n(x)),
          W("q", "Square, side %s m" % n(x), "given", True), W("q2", "Area = ?", label=True)),
        B("How do we find the area of a square?",
          ask=ASK(["side times side", "4 times the side", "2 times the side"], 0, "A square's area is its side multiplied by itself.", rot=k)),
        B("So we want %s times %s. First multiply without the decimal points: %d times %d is %d." % (n(x), n(x), X, X, D),
          W("s1", "%d × %d = %d" % (X, X, D))),
        B("How many decimal places will the answer have?",
          ask=ASK(["two, one from each", "one", "none"], 0, "Each %s has one decimal place, and the two together make two." % n(x), rot=k + 1)),
        B("So %d becomes %s." % (D, n(ans)),
          W("s2", "%s × %s = %s" % (n(x), n(x), n(ans))), W("ans", "Area = %s sq m" % n(ans), "answer", True), MARK("ans", n(ans))),
        B("Check with fractions: %s is %d tenths, and %d tenths times %d tenths is %d hundredths." % (n(x), X, X, X, D),
          W("c1", "%d ÷ 100 = %s" % (D, n(ans)))),
        B("So the area of the %s is %s square metres. Multiply, then count the decimal places." % (thing, n(ans))),
    ]
    note = "Yes! %d × %d = %d, and two decimal places make %s." % (X, X, D, n(ans))
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("decimal", X))


TYPES = [
    ("side-from-area", "Easy", 2, e_side),
    ("difference-of-two-squares", "Easy", 2, e_diff),
    ("numbers-between-two-squares", "Easy", 2, e_between),
    ("square-near-100", "Easy", 2, e_near100),
    ("square-tiles-on-a-floor", "Easy", 2, e_tiles),
    ("square-of-a-decimal", "Easy", 2, e_decimal),
]
